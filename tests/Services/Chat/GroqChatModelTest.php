<?php

declare(strict_types=1);

namespace Tests\Services\Chat;

use App\Services\Chat\ChatUnavailableException;
use App\Services\Chat\GroqChatModel;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** The GroqCloud chat completions client, against faked HTTP responses (no key, no network). */
final class GroqChatModelTest extends TestCase
{
    private const URL = 'https://api.groq.com/openai/v1/chat/completions';

    private function model(string $reasoning = 'LOW'): GroqChatModel
    {
        return new GroqChatModel(app(Factory::class), 'test-key', 'openai/gpt-oss-test', 512, 20.0, $reasoning);
    }

    /** @return array<string, mixed> */
    private static function reply(string $text, string $finish = 'stop'): array
    {
        return ['choices' => [['index' => 0, 'message' => ['role' => 'assistant', 'content' => $text], 'finish_reason' => $finish]]];
    }

    public function testSendsTheSystemPromptAndConversationInChatCompletionsShape(): void
    {
        Http::fake([self::URL => Http::response(self::reply('Buri is a palm fiber.'))]);

        $answer = $this->model()->reply('Rules', [
            ['role' => 'user', 'content' => 'Hi'],
            ['role' => 'assistant', 'content' => 'Hello!'],
            ['role' => 'user', 'content' => 'What is buri?'],
        ]);

        self::assertSame('Buri is a palm fiber.', $answer);
        Http::assertSent(fn (Request $request): bool => $request->url() === self::URL
            && $request->hasHeader('Authorization', 'Bearer test-key')
            && $request['model'] === 'openai/gpt-oss-test'
            && $request['messages'] === [
                ['role' => 'system', 'content' => 'Rules'],
                ['role' => 'user', 'content' => 'Hi'],
                ['role' => 'assistant', 'content' => 'Hello!'],
                ['role' => 'user', 'content' => 'What is buri?'],
            ]
            && $request['max_completion_tokens'] === 512
            && $request['reasoning_effort'] === 'low'
            && $request['include_reasoning'] === false);
    }

    public function testAnEmptyReasoningEffortSendsNoReasoningParameters(): void
    {
        Http::fake([self::URL => Http::response(self::reply('Ok'))]);

        $this->model('')->reply('Rules', [['role' => 'user', 'content' => 'Hi']]);

        Http::assertSent(fn (Request $request): bool => !isset($request['reasoning_effort']) && !isset($request['include_reasoning']));
    }

    public function testALengthCutReplyStillReturnsItsText(): void
    {
        Http::fake([self::URL => Http::response(self::reply('A long answer that was cut', 'length'))]);

        self::assertSame('A long answer that was cut', $this->model()->reply('Rules', [['role' => 'user', 'content' => 'Tell me all']]));
    }

    /** @return iterable<string, array{array<string, mixed>, int}> */
    public static function failures(): iterable
    {
        yield 'rate limited' => [['error' => ['type' => 'tokens', 'code' => 'rate_limit_exceeded']], 429];
        yield 'over capacity' => [['error' => ['type' => 'internal_server_error']], 503];
        yield 'filtered reply' => [self::reply('', 'content_filter'), 200];
        yield 'no choices' => [['choices' => []], 200];
        yield 'empty text' => [self::reply('   '), 200];
    }

    /** @param array<string, mixed> $body */
    #[DataProvider('failures')]
    public function testUnusableResponsesBecomeChatUnavailable(array $body, int $status): void
    {
        Http::fake([self::URL => Http::response($body, $status)]);

        $this->expectException(ChatUnavailableException::class);
        $this->model()->reply('Rules', [['role' => 'user', 'content' => 'Hi']]);
    }

    public function testConnectionFailuresBecomeChatUnavailable(): void
    {
        Http::fake([self::URL => fn () => throw new ConnectionException('timed out')]);

        $this->expectException(ChatUnavailableException::class);
        $this->model()->reply('Rules', [['role' => 'user', 'content' => 'Hi']]);
    }

    public function testErrorsNeverCarryTheApiKey(): void
    {
        Http::fake([self::URL => Http::response(['error' => ['code' => 'invalid_api_key', 'message' => 'Invalid API Key test-key']], 401)]);

        try {
            $this->model()->reply('Rules', [['role' => 'user', 'content' => 'Hi']]);
            self::fail('Expected ChatUnavailableException.');
        } catch (ChatUnavailableException $exception) {
            self::assertStringNotContainsString('test-key', $exception->getMessage());
            self::assertSame('Groq returned HTTP 401 (invalid_api_key).', $exception->getMessage());
        }
    }

    /** A streamed completion body: one server-sent event per piece, then [DONE]. */
    private static function events(array $pieces, string $finish = 'stop'): string
    {
        $lines = [];
        foreach ($pieces as $piece) {
            $lines[] = 'data: ' . json_encode(['choices' => [['index' => 0, 'delta' => ['content' => $piece], 'finish_reason' => null]]]);
        }
        $lines[] = 'data: ' . json_encode(['choices' => [['index' => 0, 'delta' => (object) [], 'finish_reason' => $finish]], 'x_groq' => ['usage' => []]]);
        $lines[] = 'data: [DONE]';

        return implode("\n\n", $lines) . "\n\n";
    }

    public function testStreamsTheReplyPieceByPiece(): void
    {
        Http::fake([self::URL => Http::response(self::events(['', '  Buri', ' is a', ' palm fiber.']), 200, ['Content-Type' => 'text/event-stream'])]);

        $pieces = iterator_to_array($this->model()->stream('Rules', [['role' => 'user', 'content' => 'What is buri?']]), false);

        self::assertSame(['Buri', ' is a', ' palm fiber.'], $pieces);
        Http::assertSent(fn (Request $request): bool => $request['stream'] === true
            && $request['reasoning_effort'] === 'low'
            && $request['messages'][0] === ['role' => 'system', 'content' => 'Rules']);
    }

    public function testNothingIsSentUntilTheFirstPieceIsRead(): void
    {
        Http::fake([self::URL => Http::response(self::events(['Hi']))]);

        $stream = $this->model()->stream('Rules', [['role' => 'user', 'content' => 'Hi']]);
        Http::assertNothingSent();

        self::assertSame('Hi', $stream->current());
        Http::assertSentCount(1);
    }

    /** @return iterable<string, array{string, int}> */
    public static function streamFailures(): iterable
    {
        yield 'rate limited' => [(string) json_encode(['error' => ['code' => 'rate_limit_exceeded']]), 429];
        yield 'filtered reply' => [self::events([], 'content_filter'), 200];
        yield 'no text' => [self::events(['  '], 'length'), 200];
        yield 'error event' => ['data: ' . json_encode(['error' => ['type' => 'internal_server_error']]) . "\n\n", 200];
    }

    #[DataProvider('streamFailures')]
    public function testUnusableStreamsBecomeChatUnavailable(string $body, int $status): void
    {
        Http::fake([self::URL => Http::response($body, $status)]);

        $this->expectException(ChatUnavailableException::class);
        iterator_to_array($this->model()->stream('Rules', [['role' => 'user', 'content' => 'Hi']]));
    }

}

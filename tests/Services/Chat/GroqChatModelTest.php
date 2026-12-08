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
}

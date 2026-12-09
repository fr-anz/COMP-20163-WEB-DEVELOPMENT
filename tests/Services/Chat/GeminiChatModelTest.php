<?php

declare(strict_types=1);

namespace Tests\Services\Chat;

use App\Services\Chat\ChatUnavailableException;
use App\Services\Chat\GeminiChatModel;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** The Gemini REST client, against faked HTTP responses (no key, no network). */
final class GeminiChatModelTest extends TestCase
{
    private const URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent';

    private function model(string $thinking = 'LOW'): GeminiChatModel
    {
        return new GeminiChatModel(app(Factory::class), 'test-key', 'gemini-test', 512, 20.0, $thinking);
    }

    /** @return array<string, mixed> */
    private static function reply(string $text, string $finish = 'STOP'): array
    {
        return ['candidates' => [['content' => ['role' => 'model', 'parts' => [['text' => $text]]], 'finishReason' => $finish]]];
    }

    public function testSendsTheSystemPromptAndConversationInGeminisShape(): void
    {
        Http::fake([self::URL => Http::response(self::reply('Buri is a palm fiber.'))]);

        $answer = $this->model()->reply('Rules', [
            ['role' => 'user', 'content' => 'Hi'],
            ['role' => 'assistant', 'content' => 'Hello!'],
            ['role' => 'user', 'content' => 'What is buri?'],
        ]);

        self::assertSame('Buri is a palm fiber.', $answer);
        Http::assertSent(function (Request $request): bool {
            return $request->url() === self::URL
                && $request->hasHeader('x-goog-api-key', 'test-key')
                && $request['systemInstruction'] === ['parts' => [['text' => 'Rules']]]
                && array_column($request['contents'], 'role') === ['user', 'model', 'user']
                && $request['contents'][2]['parts'][0]['text'] === 'What is buri?'
                && $request['generationConfig'] === ['maxOutputTokens' => 512, 'thinkingConfig' => ['thinkingLevel' => 'LOW']];
        });
    }

    public function testAnEmptyThinkingLevelLeavesTheModelDefault(): void
    {
        Http::fake([self::URL => Http::response(self::reply('Ok'))]);

        $this->model('')->reply('Rules', [['role' => 'user', 'content' => 'Hi']]);

        Http::assertSent(fn (Request $request): bool => $request['generationConfig'] === ['maxOutputTokens' => 512]);
    }

    public function testSkipsThoughtPartsAndJoinsTheAnswerParts(): void
    {
        Http::fake([self::URL => Http::response(['candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [
            ['text' => 'Planning the answer', 'thought' => true],
            ['text' => 'Pandan '],
            ['text' => 'is soft.'],
        ]]]]])]);

        self::assertSame('Pandan is soft.', $this->model()->reply('Rules', [['role' => 'user', 'content' => 'Pandan?']]));
    }

    public function testAMaxTokensReplyStillReturnsItsText(): void
    {
        Http::fake([self::URL => Http::response(self::reply('A long answer that was cut', 'MAX_TOKENS'))]);

        self::assertSame('A long answer that was cut', $this->model()->reply('Rules', [['role' => 'user', 'content' => 'Tell me all']]));
    }

    /** @return iterable<string, array{array<string, mixed>, int}> */
    public static function failures(): iterable
    {
        yield 'HTTP error' => [['error' => ['status' => 'RESOURCE_EXHAUSTED']], 429];
        yield 'blocked prompt' => [['promptFeedback' => ['blockReason' => 'SAFETY']], 200];
        yield 'withheld reply' => [self::reply('', 'SAFETY'), 200];
        yield 'no candidates' => [['candidates' => []], 200];
        yield 'empty text' => [self::reply('   '), 200];
    }

    /** @param array<string, mixed> $body */
    #[\PHPUnit\Framework\Attributes\DataProvider('failures')]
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
        Http::fake([self::URL => Http::response(['error' => ['status' => 'PERMISSION_DENIED', 'message' => 'key test-key bad']], 403)]);

        try {
            $this->model()->reply('Rules', [['role' => 'user', 'content' => 'Hi']]);
            self::fail('Expected ChatUnavailableException.');
        } catch (ChatUnavailableException $exception) {
            self::assertStringNotContainsString('test-key', $exception->getMessage());
            self::assertStringContainsString('403', $exception->getMessage());
        }
    }

}

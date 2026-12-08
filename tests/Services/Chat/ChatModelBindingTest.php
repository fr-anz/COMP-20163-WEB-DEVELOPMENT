<?php

declare(strict_types=1);

namespace Tests\Services\Chat;

use App\Services\Chat\ChatModel;
use App\Services\Chat\GeminiChatModel;
use App\Services\Chat\GroqChatModel;
use Tests\TestCase;

/** HABI_CHAT_PROVIDER picks the model client; Groq is the default. */
final class ChatModelBindingTest extends TestCase
{
    public function testGroqIsTheDefaultProvider(): void
    {
        self::assertSame('groq', config('habi.chat.provider'));
        self::assertInstanceOf(GroqChatModel::class, app(ChatModel::class));
    }

    public function testGeminiCanBeChosen(): void
    {
        config(['habi.chat.provider' => 'gemini']);

        self::assertInstanceOf(GeminiChatModel::class, app(ChatModel::class));
    }
}

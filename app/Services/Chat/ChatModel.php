<?php

declare(strict_types=1);

namespace App\Services\Chat;

/**
 * The language model behind the chatbot. The production binding calls GroqCloud
 * (or Google Gemini with HABI_CHAT_PROVIDER=gemini); tests bind a fake so they
 * never need an API key or the network.
 */
interface ChatModel
{
    /**
     * @param list<array{role: 'user'|'assistant', content: string}> $messages oldest first, ending with the user's turn
     *
     * @throws ChatUnavailableException when no reply can be produced
     */
    public function reply(string $system, array $messages): string;
}

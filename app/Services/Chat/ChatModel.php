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

    /**
     * The same reply, in pieces as the model writes them. Nothing is sent
     * until the first piece is requested; a failure before the first piece
     * throws there, a later one mid-way through.
     *
     * @param list<array{role: 'user'|'assistant', content: string}> $messages oldest first, ending with the user's turn
     *
     * @return \Generator<int, string>
     *
     * @throws ChatUnavailableException when no (further) text can be produced
     */
    public function stream(string $system, array $messages): \Generator;
}

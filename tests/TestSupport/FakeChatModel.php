<?php

declare(strict_types=1);

namespace Tests\TestSupport;

use App\Services\Chat\ChatModel;
use App\Services\Chat\ChatUnavailableException;

/**
 * ChatModel stand-in: records each call and returns a fixed reply (or fails).
 * stream() yields the reply word by word; `$failMidway` makes it fail after
 * the first word.
 */
final class FakeChatModel implements ChatModel
{
    /** @var list<array{system: string, messages: list<array{role: string, content: string}>}> */
    public array $calls = [];

    public function __construct(
        private readonly string $answer = 'Lakapati is woven from buri.',
        private readonly bool $fail = false,
        private readonly bool $failMidway = false,
    ) {
    }

    public function reply(string $system, array $messages): string
    {
        $this->calls[] = ['system' => $system, 'messages' => $messages];
        if ($this->fail) {
            throw new ChatUnavailableException('fake failure');
        }

        return $this->answer;
    }

    public function stream(string $system, array $messages): \Generator
    {
        $this->calls[] = ['system' => $system, 'messages' => $messages];
        if ($this->fail) {
            throw new ChatUnavailableException('fake failure');
        }
        foreach (preg_split('/(?<= )/', $this->answer) ?: [] as $index => $word) {
            if ($this->failMidway && $index === 1) {
                throw new ChatUnavailableException('fake failure part-way');
            }
            yield $word;
        }
    }
}

<?php

declare(strict_types=1);

namespace App\Services\Chat;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Factory as Http;

/**
 * ChatModel on GroqCloud's OpenAI-compatible chat completions API, through
 * Laravel's HTTP client. Short, non-streamed replies with a hard timeout and
 * no retries: a chat request holds one PHP server worker for as long as the
 * model takes.
 *
 * `$reasoningEffort` is sent as reasoning_effort (low, medium, high) with the
 * reasoning left out of the response, for reasoning models such as
 * openai/gpt-oss-120b. Leave it empty for models without reasoning, which
 * reject both parameters.
 */
final class GroqChatModel implements ChatModel
{
    public const BASE_URL = 'https://api.groq.com/openai/v1';

    public function __construct(
        private readonly Http $http,
        private readonly string $apiKey,
        private readonly string $model,
        private readonly int $maxTokens,
        private readonly float $timeout,
        private readonly string $reasoningEffort = '',
        private readonly string $baseUrl = self::BASE_URL,
    ) {
    }

    public function reply(string $system, array $messages): string
    {
        $body = [
            'model' => $this->model,
            'messages' => [['role' => 'system', 'content' => $system], ...array_map(
                static fn (array $message): array => ['role' => $message['role'], 'content' => $message['content']],
                $messages,
            )],
            'max_completion_tokens' => $this->maxTokens,
        ];
        if ($this->reasoningEffort !== '') {
            $body['reasoning_effort'] = strtolower($this->reasoningEffort);
            $body['include_reasoning'] = false;
        }

        try {
            $response = $this->http
                ->withToken($this->apiKey)
                ->acceptJson()
                ->timeout($this->timeout)
                ->connectTimeout(min(5.0, $this->timeout))
                ->post(rtrim($this->baseUrl, '/') . '/chat/completions', $body);
        } catch (ConnectionException $exception) {
            throw new ChatUnavailableException('Groq request failed: ' . $exception->getMessage(), 0, $exception);
        }

        if ($response->failed()) {
            // The message may echo the request; log only the status and Groq's error code.
            throw new ChatUnavailableException(sprintf(
                'Groq returned HTTP %d (%s).',
                $response->status(),
                (string) ($response->json('error.code') ?? $response->json('error.type') ?? 'unknown'),
            ));
        }

        $choice = $response->json('choices.0');
        if (!is_array($choice)) {
            throw new ChatUnavailableException('Groq returned no choice.');
        }
        $finish = (string) ($choice['finish_reason'] ?? '');
        if ($finish === 'content_filter') {
            throw new ChatUnavailableException('Groq withheld the reply (content_filter).');
        }
        $text = trim((string) ($choice['message']['content'] ?? ''));
        if ($text === '') {
            throw new ChatUnavailableException("Groq returned no text ({$finish}).");
        }

        return $text;
    }
}

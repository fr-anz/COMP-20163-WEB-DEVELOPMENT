<?php

declare(strict_types=1);

namespace App\Services\Chat;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Factory as Http;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Psr\Http\Message\StreamInterface;
use RuntimeException;

/**
 * ChatModel on GroqCloud's OpenAI-compatible chat completions API, through
 * Laravel's HTTP client, with a hard timeout and no retries: a chat request
 * holds one PHP server worker for as long as the model takes. `stream()`
 * reads the server-sent events of a streamed completion, so the chatbot can
 * show the reply as it is written.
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
        $response = $this->send($this->request(), $this->body($system, $messages));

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

    public function stream(string $system, array $messages): \Generator
    {
        $response = $this->send($this->request()->withOptions(['stream' => true]), $this->body($system, $messages) + ['stream' => true]);

        $started = false;
        $finish = '';
        foreach ($this->events($response->toPsrResponse()->getBody()) as $event) {
            if (isset($event['error'])) {
                throw new ChatUnavailableException(sprintf('Groq stream error (%s).', (string) ($event['error']['code'] ?? $event['error']['type'] ?? 'unknown')));
            }
            $choice = $event['choices'][0] ?? null;
            if (!is_array($choice)) {
                continue;
            }
            $finish = (string) ($choice['finish_reason'] ?? $finish);
            if ($finish === 'content_filter') {
                throw new ChatUnavailableException('Groq withheld the reply (content_filter).');
            }
            $text = $choice['delta']['content'] ?? null;
            if (!is_string($text)) {
                continue;
            }
            // Like reply(), the answer starts at its first visible character.
            if (!$started) {
                $text = ltrim($text);
                if ($text === '') {
                    continue;
                }
                $started = true;
            }
            yield $text;
        }

        if (!$started) {
            throw new ChatUnavailableException("Groq returned no text ({$finish}).");
        }
    }

    /**
     * @param list<array{role: string, content: string}> $messages
     *
     * @return array<string, mixed>
     */
    private function body(string $system, array $messages): array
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

        return $body;
    }

    private function request(): PendingRequest
    {
        return $this->http
            ->withToken($this->apiKey)
            ->acceptJson()
            ->timeout($this->timeout)
            ->connectTimeout(min(5.0, $this->timeout));
    }

    /** @param array<string, mixed> $body */
    private function send(PendingRequest $request, array $body): Response
    {
        try {
            $response = $request->post(rtrim($this->baseUrl, '/') . '/chat/completions', $body);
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

        return $response;
    }

    /**
     * The JSON payloads of a server-sent event stream ("data: {...}" lines),
     * up to "data: [DONE]".
     *
     * @return \Generator<int, array<string, mixed>>
     */
    private function events(StreamInterface $body): \Generator
    {
        $buffer = '';
        try {
            while (true) {
                $end = strpos($buffer, "\n");
                if ($end === false) {
                    if ($body->eof()) {
                        $line = $buffer;
                        $buffer = '';
                        if (trim($line) === '') {
                            return;
                        }
                    } else {
                        $buffer .= $body->read(8192);
                        continue;
                    }
                } else {
                    $line = substr($buffer, 0, $end);
                    $buffer = substr($buffer, $end + 1);
                }
                $line = trim($line);
                if (!str_starts_with($line, 'data:')) {
                    continue;
                }
                $data = trim(substr($line, 5));
                if ($data === '[DONE]') {
                    return;
                }
                $event = json_decode($data, true);
                if (is_array($event)) {
                    yield $event;
                }
            }
        } catch (RuntimeException $exception) {
            // A read timeout or dropped connection part-way through.
            throw new ChatUnavailableException('Groq stream broke: ' . $exception->getMessage(), 0, $exception);
        }
    }
}

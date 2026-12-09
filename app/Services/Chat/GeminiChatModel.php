<?php

declare(strict_types=1);

namespace App\Services\Chat;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Factory as Http;

/**
 * ChatModel on Google's Gemini API (REST generateContent through Laravel's
 * HTTP client). Short, non-streamed replies with a hard timeout and no
 * retries: PHP's built-in server has a fixed number of workers, and a chat
 * request holds one for as long as the model takes.
 */
final class GeminiChatModel implements ChatModel
{
    public const BASE_URL = 'https://generativelanguage.googleapis.com';

    /** Finish reasons that mean the candidate was withheld, not completed. */
    private const WITHHELD = ['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII', 'OTHER'];

    public function __construct(
        private readonly Http $http,
        private readonly string $apiKey,
        private readonly string $model,
        private readonly int $maxTokens,
        private readonly float $timeout,
        private readonly string $thinkingLevel = '',
        private readonly string $baseUrl = self::BASE_URL,
    ) {
    }

    public function reply(string $system, array $messages): string
    {
        $generation = ['maxOutputTokens' => $this->maxTokens];
        if ($this->thinkingLevel !== '') {
            $generation['thinkingConfig'] = ['thinkingLevel' => $this->thinkingLevel];
        }

        try {
            $response = $this->http
                ->withHeaders(['x-goog-api-key' => $this->apiKey])
                ->acceptJson()
                ->timeout($this->timeout)
                ->connectTimeout(min(5.0, $this->timeout))
                ->post(rtrim($this->baseUrl, '/') . '/v1beta/models/' . rawurlencode($this->model) . ':generateContent', [
                    'systemInstruction' => ['parts' => [['text' => $system]]],
                    'contents' => array_map(static fn (array $message): array => [
                        'role' => $message['role'] === 'assistant' ? 'model' : 'user',
                        'parts' => [['text' => $message['content']]],
                    ], $messages),
                    'generationConfig' => $generation,
                ]);
        } catch (ConnectionException $exception) {
            throw new ChatUnavailableException('Gemini request failed: ' . $exception->getMessage(), 0, $exception);
        }

        if ($response->failed()) {
            // The body may echo the request; log only the status and Google's error status.
            throw new ChatUnavailableException(sprintf(
                'Gemini returned HTTP %d (%s).',
                $response->status(),
                (string) $response->json('error.status', 'unknown'),
            ));
        }

        $blocked = $response->json('promptFeedback.blockReason');
        if (is_string($blocked) && $blocked !== '') {
            throw new ChatUnavailableException("Gemini blocked the prompt ({$blocked}).");
        }

        $candidate = $response->json('candidates.0');
        if (!is_array($candidate)) {
            throw new ChatUnavailableException('Gemini returned no candidate.');
        }
        $finish = (string) ($candidate['finishReason'] ?? '');
        if (in_array($finish, self::WITHHELD, true)) {
            throw new ChatUnavailableException("Gemini withheld the reply ({$finish}).");
        }

        $text = '';
        foreach ($candidate['content']['parts'] ?? [] as $part) {
            // Thought summaries are not part of the answer.
            if (is_array($part) && empty($part['thought']) && is_string($part['text'] ?? null)) {
                $text .= $part['text'];
            }
        }
        $text = trim($text);
        if ($text === '') {
            throw new ChatUnavailableException("Gemini returned no text ({$finish}).");
        }

        return $text;
    }

    /** Gemini replies arrive whole: the stream is the full reply as one piece. */
    public function stream(string $system, array $messages): \Generator
    {
        yield $this->reply($system, $messages);
    }
}

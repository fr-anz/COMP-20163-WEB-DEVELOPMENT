<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\Chat\ChatService;
use App\Services\Chat\ChatUnavailableException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * The shop chatbot's endpoint (R45). The conversation lives in the visitor's
 * session, so the browser cannot rewrite earlier turns.
 *
 * A reply streams as newline-delimited JSON while the model writes it:
 * {"type":"delta","text":"..."} lines, then {"type":"done","sources":[...]},
 * or {"type":"error","message":"..."} if the model fails part-way. A model
 * that fails before its first words still gets a 503 JSON response.
 */
class ChatController extends Controller
{
    public const MAX_QUESTION = 500;

    private const SESSION_KEY = 'chat_history';

    /** Characters kept per stored turn. */
    private const MAX_STORED = 2000;

    /** Longest page path accepted as context. */
    private const MAX_PAGE = 200;

    public function ask(Request $request, ChatService $chat): JsonResponse|StreamedResponse
    {
        abort_unless((bool) config('habi.chat.enabled'), 404);

        $question = $request->input('message');
        $question = is_string($question) ? trim($question) : '';
        if ($question === '' || mb_strlen($question) > self::MAX_QUESTION) {
            return response()->json(['message' => __('chat.invalid')], 422);
        }

        $history = $request->session()->get(self::SESSION_KEY, []);
        $history = is_array($history) ? array_values($history) : [];

        try {
            $result = $chat->stream($question, $history, self::page($request->input('page')));
            $chunks = $result['chunks'];
            // Waits for the model's first words, so a refused request is still a 503.
            $chunks->current();
        } catch (ChatUnavailableException $exception) {
            Log::warning('chat: ' . $exception->getMessage());

            return response()->json(['message' => __('chat.unavailable')], 503);
        }

        $sources = $result['sources'];

        return response()->stream(function () use ($request, $chunks, $sources, $history, $question): \Generator {
            $answer = '';
            try {
                while ($chunks->valid()) {
                    $text = (string) $chunks->current();
                    $answer .= $text;
                    yield self::line(['type' => 'delta', 'text' => $text]);
                    $chunks->next();
                }
            } catch (ChatUnavailableException $exception) {
                Log::warning('chat: ' . $exception->getMessage());
                yield self::line(['type' => 'error', 'message' => __('chat.unavailable')]);

                return;
            }

            $answer = trim($answer);
            $history[] = ['role' => 'user', 'content' => $question];
            $history[] = ['role' => 'assistant', 'content' => mb_substr($answer, 0, self::MAX_STORED)];
            // The session middleware saved before the stream began, so save again.
            $session = $request->session();
            $session->put(self::SESSION_KEY, array_slice($history, -ChatService::HISTORY_MESSAGES));
            $session->save();

            yield self::line(['type' => 'done', 'sources' => $sources]);
        }, 200, ['Content-Type' => 'application/x-ndjson; charset=UTF-8', 'Cache-Control' => 'no-cache, no-store']);
    }

    public function reset(Request $request): JsonResponse
    {
        abort_unless((bool) config('habi.chat.enabled'), 404);
        $request->session()->forget(self::SESSION_KEY);

        return response()->json(['ok' => true]);
    }

    /** The path of the storefront page the question came from, or null. */
    private static function page(mixed $page): ?string
    {
        // Site-relative only ("/product/x", not "//host/..." or a full URL).
        if (!is_string($page) || strlen($page) > self::MAX_PAGE || !str_starts_with($page, '/') || str_starts_with($page, '//')) {
            return null;
        }
        $path = parse_url($page, PHP_URL_PATH);

        return is_string($path) ? $path : null;
    }

    /** @param array<string, mixed> $event */
    private static function line(array $event): string
    {
        return json_encode($event, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR) . "\n";
    }
}

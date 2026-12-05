<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\Chat\ChatService;
use App\Services\Chat\ChatUnavailableException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

/**
 * The shop chatbot's JSON endpoint (R45). The conversation lives in the
 * visitor's session, so the browser cannot rewrite earlier turns.
 */
class ChatController extends Controller
{
    public const MAX_QUESTION = 500;

    private const SESSION_KEY = 'chat_history';

    /** Characters kept per stored turn. */
    private const MAX_STORED = 2000;

    public function ask(Request $request, ChatService $chat): JsonResponse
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
            $result = $chat->ask($question, $history);
        } catch (ChatUnavailableException $exception) {
            Log::warning('chat: ' . $exception->getMessage());

            return response()->json(['message' => __('chat.unavailable')], 503);
        }

        $history[] = ['role' => 'user', 'content' => $question];
        $history[] = ['role' => 'assistant', 'content' => mb_substr($result['answer'], 0, self::MAX_STORED)];
        $request->session()->put(self::SESSION_KEY, array_slice($history, -ChatService::HISTORY_MESSAGES));

        return response()->json($result);
    }

    public function reset(Request $request): JsonResponse
    {
        abort_unless((bool) config('habi.chat.enabled'), 404);
        $request->session()->forget(self::SESSION_KEY);

        return response()->json(['ok' => true]);
    }
}

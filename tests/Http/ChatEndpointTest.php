<?php

declare(strict_types=1);

namespace Tests\Http;

use App\Services\Chat\ChatModel;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Page;
use Tests\TestSupport\FakeChatModel;
use Tests\TestSupport\HttpTestCase;

/** The shop chatbot endpoint and its switch (R45). */
final class ChatEndpointTest extends HttpTestCase
{
    private FakeChatModel $model;

    protected function setUp(): void
    {
        parent::setUp();
        config(['habi.chat.enabled' => true, 'habi.chat.per_visitor_per_minute' => 100, 'habi.chat.site_per_minute' => 100]);
        $this->model = new FakeChatModel();
        $this->app->instance(ChatModel::class, $this->model);
    }

    /**
     * The NDJSON events of a streamed reply.
     *
     * @return list<array<string, mixed>>
     */
    private static function events(TestResponse $response): array
    {
        $response->assertOk()->assertHeader('Content-Type', 'application/x-ndjson; charset=UTF-8');
        $lines = array_filter(explode("\n", $response->streamedContent()), static fn (string $line): bool => $line !== '');

        return array_values(array_map(static fn (string $line): array => json_decode($line, true, flags: JSON_THROW_ON_ERROR), $lines));
    }

    public function testStreamsTheAnswerThenItsSourcesAndKeepsTheConversationInTheSession(): void
    {
        $response = $this->postJson('/api/chat', ['message' => 'Tell me about the Lakapati Buslo']);
        $events = self::events($response);

        $deltas = array_filter($events, static fn (array $event): bool => $event['type'] === 'delta');
        self::assertGreaterThan(1, count($deltas), 'The answer arrives in pieces.');
        self::assertSame('Lakapati is woven from buri.', implode('', array_column($deltas, 'text')));
        $done = end($events);
        self::assertSame('done', $done['type']);
        self::assertContains(['title' => 'Lakapati Buslo', 'url' => '/product/lakapati-buslo'], $done['sources']);
        $response->assertSessionHas('chat_history', [
            ['role' => 'user', 'content' => 'Tell me about the Lakapati Buslo'],
            ['role' => 'assistant', 'content' => 'Lakapati is woven from buri.'],
        ]);

        self::events($this->postJson('/api/chat', ['message' => 'And the price?']));
        $messages = $this->model->calls[1]['messages'];
        self::assertSame('Tell me about the Lakapati Buslo', $messages[0]['content']);
        self::assertSame('assistant', $messages[1]['role']);

        $this->postJson('/api/chat/reset')->assertOk()->assertSessionMissing('chat_history');
    }

    public function testAnswersAboutThePageTheVisitorIsOn(): void
    {
        $events = self::events($this->postJson('/api/chat', ['message' => 'Who wove this bag?', 'page' => '/product/habagat-tampipi']));

        $turn = $this->model->calls[0]['messages'][0]['content'];
        self::assertStringContainsString('<doc kind="product" page="/product/habagat-tampipi" current="true">', $turn);
        self::assertStringContainsString('Woven by: Aling Rosa Reyes', $turn);
        self::assertStringContainsString('The visitor is viewing the page for "Habagat Tampipi"', $turn);
        self::assertNotContains('/product/habagat-tampipi', array_column(end($events)['sources'], 'url'), 'The page the visitor is on is not linked.');
    }

    public function testIgnoresPageContextThatIsNotAStorefrontPath(): void
    {
        foreach (['https://evil.example/product/habagat-tampipi', '/cart', ['/product/habagat-tampipi'], str_repeat('/a', 150)] as $page) {
            self::events($this->postJson('/api/chat', ['message' => 'Who wove this bag?', 'page' => $page]));
        }

        foreach ($this->model->calls as $call) {
            self::assertStringNotContainsString('current="true"', $call['messages'][0]['content']);
        }
    }

    public function testAFailurePartWayEndsTheStreamWithAnErrorAndKeepsNoHistory(): void
    {
        $this->app->instance(ChatModel::class, new FakeChatModel(failMidway: true));

        $events = self::events($this->postJson('/api/chat', ['message' => 'buri']));

        self::assertSame(['type' => 'delta', 'text' => 'Lakapati '], $events[0]);
        self::assertSame(['type' => 'error', 'message' => __('chat.unavailable')], end($events));
        self::assertNull(session('chat_history'));
    }

    public function testRejectsEmptyAndOverlongQuestions(): void
    {
        $this->postJson('/api/chat', ['message' => '   '])->assertStatus(422)->assertJsonPath('message', __('chat.invalid'));
        $this->postJson('/api/chat', ['message' => str_repeat('a', 501)])->assertStatus(422);
        $this->postJson('/api/chat', [])->assertStatus(422);
        $this->postJson('/api/chat', ['message' => ['not', 'text']])->assertStatus(422);
        $this->postJson('/api/chat', ['message' => str_repeat('a', 500)])->assertOk();
        self::assertCount(1, $this->model->calls);
    }

    public function testRateLimitsEachVisitor(): void
    {
        config(['habi.chat.per_visitor_per_minute' => 3]);
        for ($i = 0; $i < 3; $i++) {
            $this->postJson('/api/chat', ['message' => 'buri'])->assertOk();
        }

        $this->postJson('/api/chat', ['message' => 'buri'])->assertStatus(429);
        self::assertCount(3, $this->model->calls);
    }

    public function testTheSiteWideCapAppliesAcrossVisitors(): void
    {
        config(['habi.chat.site_per_minute' => 2]);

        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.1'])->postJson('/api/chat', ['message' => 'buri'])->assertOk();
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.2'])->postJson('/api/chat', ['message' => 'buri'])->assertOk();
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.3'])->postJson('/api/chat', ['message' => 'buri'])->assertStatus(429);
    }

    public function testModelFailureIsA503WithAFriendlyMessage(): void
    {
        $this->app->instance(ChatModel::class, new FakeChatModel(fail: true));

        $this->postJson('/api/chat', ['message' => 'buri'])
            ->assertStatus(503)
            ->assertJsonPath('message', __('chat.unavailable'))
            ->assertSessionMissing('chat_history');
    }

    public function testWithoutAKeyTheChatIsOffEverywhere(): void
    {
        config(['habi.chat.enabled' => false]);

        $this->postJson('/api/chat', ['message' => 'buri'])->assertNotFound();
        $this->get('/')->assertOk()->assertInertia(fn (Page $page) => $page->where('chatEnabled', false));
    }

    public function testStorefrontOffersTheChatAndStaffScreensDoNot(): void
    {
        $this->get('/')->assertOk()->assertInertia(fn (Page $page) => $page->where('chatEnabled', true));
        $this->get('/admin/login')->assertOk()->assertInertia(fn (Page $page) => $page->where('chatEnabled', false));
    }
}

<?php

declare(strict_types=1);

namespace Tests\Http;

use App\Services\Chat\ChatModel;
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

    public function testAnswersWithSourcesAndKeepsTheConversationInTheSession(): void
    {
        $response = $this->postJson('/api/chat', ['message' => 'Tell me about the Lakapati Buslo']);

        $response->assertOk()
            ->assertJsonPath('answer', 'Lakapati is woven from buri.')
            ->assertJsonFragment(['title' => 'Lakapati Buslo', 'url' => '/product/lakapati-buslo']);
        $response->assertSessionHas('chat_history', [
            ['role' => 'user', 'content' => 'Tell me about the Lakapati Buslo'],
            ['role' => 'assistant', 'content' => 'Lakapati is woven from buri.'],
        ]);

        $this->postJson('/api/chat', ['message' => 'And the price?'])->assertOk();
        $messages = $this->model->calls[1]['messages'];
        self::assertSame('Tell me about the Lakapati Buslo', $messages[0]['content']);
        self::assertSame('assistant', $messages[1]['role']);

        $this->postJson('/api/chat/reset')->assertOk()->assertSessionMissing('chat_history');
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

<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Services\AdminProductService;
use App\Services\AuthService;
use App\Services\OrderService;
use App\Services\StockService;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Admin sign-in/out (R19), dashboard (R18) and stock audit log (R18, R21).
 * Sign-in regenerates the session ID and rotates the CSRF token; failures
 * always show the same generic message and the AuthService throttle.
 */
final class AdminController extends AdminScreen
{
    private const INVALID = 'Invalid email or password.';

    public function __construct(
        private readonly AuthService $auth,
        private readonly AdminProductService $products,
        private readonly OrderService $orders,
        private readonly StockService $stock,
    ) {
    }

    public function loginForm(): Response
    {
        if ($this->adminId() > 0) {
            return $this->redirect('/admin');
        }
        $feedback = $this->takeFeedback('login');

        return $this->page('login', [
            'email' => (string) ($feedback['values']['email'] ?? ''),
            'message' => $feedback['message'] ?? null,
        ]);
    }

    public function login(Request $request): Response
    {
        $email = is_string($request->post('email')) ? trim($request->post('email')) : '';
        $password = is_string($request->post('password')) ? $request->post('password') : '';

        $result = $this->auth->attempt($email, $password, (string) $request->ip());
        if ($result['status'] === AuthService::STATUS_OK) {
            $session = $request->session();
            $session->regenerate();
            // One staff role per session (SDD §15.1): an admin sign-in ends any weaver sign-in.
            $session->forget(['weaver_id', 'weaver_email']);
            $session->put('admin_id', $result['admin']['id']);
            $session->put('admin_email', $result['admin']['email']);
            $session->regenerateToken();

            return $this->redirect('/admin');
        }

        $locked = $result['status'] === AuthService::STATUS_LOCKED;
        $this->feedback('login', ['email' => mb_substr($email, 0, 254)], [], $locked
            ? sprintf(
                'Too many failed sign-in attempts. Wait %d seconds, then try again.',
                $result['retry_after'] ?? AuthService::LOCKOUT_SECONDS
            )
            : self::INVALID);

        return $this->redirect('/admin/login');
    }

    public function logout(Request $request): Response
    {
        $request->session()->forget(['admin_id', 'admin_email']);
        $request->session()->regenerate();
        $request->session()->regenerateToken();
        $this->flash('success', 'You are signed out.');

        return $this->redirect('/admin/login');
    }

    public function dashboard(): Response
    {
        return $this->page('dashboard', [
            'active_nav' => 'dashboard',
            'metrics' => $this->products->metrics(),
            'summary' => $this->orders->adminSummary(),
        ]);
    }

    public function audit(Request $request): Response
    {
        $product = $request->query('product');
        $page = $request->query('page');
        $productId = is_string($product) && ctype_digit($product) ? (int) $product : null;

        return $this->page('audit', [
            'active_nav' => 'audit',
            'audit' => $this->stock->audit(is_string($page) && ctype_digit($page) ? (int) $page : 1, $productId),
            'product_id' => $productId,
            'products' => $this->products->list()['products'],
        ]);
    }
}

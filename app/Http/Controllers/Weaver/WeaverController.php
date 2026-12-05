<?php

declare(strict_types=1);

namespace App\Http\Controllers\Weaver;

use App\Services\AdminActionException;
use App\Services\AuthService;
use App\Services\EarningsService;
use App\Services\ImageUploadService;
use App\Services\WeaverOrderService;
use App\Services\WeaverProductService;
use App\Services\WeaverService;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Weaver sign-in/out (R34), dashboard, own profile (R35), own order items
 * (R38) and earnings (R39). Sign-in and sign-out regenerate the session ID
 * and rotate the CSRF token; a session holds one staff role, so signing in
 * as a weaver drops any administrator sign-in. The weaver id always comes
 * from the WeaverAuth middleware, never from the request body or URL.
 */
final class WeaverController extends WeaverScreen
{
    private const INVALID = 'Invalid email or password.';

    public function __construct(
        private readonly AuthService $auth,
        private readonly WeaverService $weavers,
        private readonly WeaverProductService $products,
        private readonly WeaverOrderService $orders,
        private readonly EarningsService $earnings,
        private readonly ImageUploadService $uploads,
    ) {
    }

    public function loginForm(Request $request): Response
    {
        $id = $request->session()->get('weaver_id');
        if (is_int($id) && $id > 0 && $this->weavers->findActive($id) !== null) {
            return $this->redirect('/weaver');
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

        $result = $this->auth->attemptWeaver($email, $password, (string) $request->ip());
        if ($result['status'] === AuthService::STATUS_OK) {
            $session = $request->session();
            $session->regenerate();
            $session->forget(['admin_id', 'admin_email']);
            $session->put('weaver_id', $result['weaver']['id']);
            $session->put('weaver_email', $result['weaver']['email']);
            $session->regenerateToken();

            return $this->redirect('/weaver');
        }

        $locked = $result['status'] === AuthService::STATUS_LOCKED;
        $this->feedback('login', ['email' => mb_substr($email, 0, 254)], [], $locked
            ? sprintf(
                'Too many failed sign-in attempts. Wait %d seconds, then try again.',
                $result['retry_after'] ?? AuthService::LOCKOUT_SECONDS
            )
            : self::INVALID);

        return $this->redirect('/weaver/login');
    }

    public function logout(Request $request): Response
    {
        $request->session()->forget(['weaver_id', 'weaver_email']);
        $request->session()->regenerate();
        $request->session()->regenerateToken();
        $this->flash('success', 'You are signed out.');

        return $this->redirect('/weaver/login');
    }

    public function dashboard(Request $request): Response
    {
        $weaverId = $this->weaverId($request);

        return $this->page('dashboard', [
            'active_nav' => 'dashboard',
            'weaver' => $this->weaver($request),
            'earnings' => $this->earnings->summary($weaverId),
            'counts' => $this->products->statusCounts($weaverId),
            'low_stock' => $this->products->lowStock($weaverId),
            'recent' => $this->orders->recent($weaverId),
        ]);
    }

    public function profileForm(Request $request): Response
    {
        $weaver = $this->weaver($request);
        $feedback = $this->takeFeedback('profile');

        return $this->page('profile', [
            'active_nav' => 'profile',
            'weaver' => $weaver,
            'values' => $feedback['values'] ?? array_intersect_key($weaver, WeaverService::PROFILE_LIMITS),
            'errors' => $feedback['errors'] ?? [],
            'limits' => WeaverService::PROFILE_LIMITS,
        ]);
    }

    public function saveProfile(Request $request): Response
    {
        $weaverId = $this->weaverId($request);
        $result = $this->weavers->validateProfile(self::body($request));
        $errors = $result['errors'];
        $photo = null;
        $file = $request->file('photo');
        if (ImageUploadService::provided($file)) {
            try {
                $photo = $this->uploads->validate($file);
            } catch (AdminActionException $invalid) {
                $errors['photo'] = $invalid->getMessage();
            }
        }
        if ($errors !== []) {
            $this->feedback('profile', $result['values'], $errors);

            return $this->redirect('/weaver/profile');
        }

        $path = $photo === null ? null : $this->uploads->store($photo);
        try {
            $this->weavers->updateProfile($weaverId, $result['values'], $path);
        } catch (Throwable $failure) {
            if ($path !== null) {
                $this->uploads->discard($path);
            }
            throw $failure;
        }
        $this->flash('success', 'Your profile was saved.');

        return $this->redirect('/weaver/profile');
    }

    public function orders(Request $request): Response
    {
        $query = $request->query();
        $page = is_string($query['page'] ?? null) && ctype_digit($query['page']) ? (int) $query['page'] : 1;

        return $this->page('orders', array_merge(
            $this->orders->list($this->weaverId($request), $page),
            ['active_nav' => 'orders']
        ));
    }

    public function order(Request $request, string $number): Response
    {
        $order = $this->orders->find($this->weaverId($request), $number);
        abort_if($order === null, 404);

        return $this->page('order', ['active_nav' => 'orders', 'order' => $order]);
    }

    public function earnings(Request $request): Response
    {
        $query = $request->query();

        return $this->page('earnings', [
            'active_nav' => 'earnings',
            'earnings' => $this->earnings->summary(
                $this->weaverId($request),
                $query['from'] ?? null,
                $query['to'] ?? null
            ),
        ]);
    }

}

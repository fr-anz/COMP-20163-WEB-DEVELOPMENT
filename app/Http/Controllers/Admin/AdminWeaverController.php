<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Services\AdminActionException;
use App\Services\AdminWeaverService;
use App\Services\ImageUploadService;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Admin weaver accounts (R40) and weaver-profile content (R43). The form is
 * a page (…/new, …/{id}/edit) with an optional photo; Set password and
 * Deactivate are dialogs over the list, each at its own URL. A generated password
 * is shown once in the next flash and never again; entered passwords are
 * never echoed or kept in form feedback.
 */
final class AdminWeaverController extends AdminScreen
{
    public function __construct(
        private readonly AdminWeaverService $weavers,
        private readonly ImageUploadService $uploads,
    ) {
    }

    public function index(Request $request): Response
    {
        return $this->renderList(null);
    }

    public function createForm(Request $request): Response
    {
        return $this->renderForm(null);
    }

    public function create(Request $request): Response
    {
        $result = $this->weavers->validate(self::body($request), null);
        $errors = $result['errors'];
        $photo = $this->checkPhoto($request, $errors);
        if ($errors !== []) {
            $this->feedback('weaver-new', array_merge($result['values'], ['password' => '']), $errors);

            return $this->redirect('/admin/weavers/new');
        }
        $path = $photo === null ? null : $this->uploads->store($photo);
        try {
            $created = $this->weavers->create($result['values'], $this->adminId(), $path);
        } catch (Throwable $failure) {
            if ($path !== null) {
                $this->uploads->discard($path);
            }
            if (!$failure instanceof AdminActionException) {
                throw $failure;
            }
            $this->feedback('weaver-new', array_merge($result['values'], ['password' => '']), [
                $failure->field ?? 'email' => $failure->getMessage(),
            ]);

            return $this->redirect('/admin/weavers/new');
        }
        $this->flash('success', $created['password'] === null
            ? sprintf('%s can now sign in at /weaver/login.', $result['values']['display_name'])
            : sprintf(
                '%s can now sign in at /weaver/login with the temporary password %s — share it now;'
                . ' it is not shown again.',
                $result['values']['display_name'],
                $created['password']
            ));

        return $this->redirect('/admin/weavers');
    }

    public function editForm(Request $request, string $id): Response
    {
        $weaver = $this->weavers->find((int) $id);

        return $weaver === null ? $this->notFound() : $this->renderForm($weaver);
    }

    public function update(Request $request, string $id): Response
    {
        $weaver = $this->weavers->find((int) $id);
        abort_if($weaver === null, 404);
        $form = '/admin/weavers/' . $weaver['id'] . '/edit';
        $result = $this->weavers->validate(self::body($request), $weaver['id']);
        $errors = $result['errors'];
        $photo = $this->checkPhoto($request, $errors);
        if ($errors !== []) {
            $this->feedback('weaver-' . $weaver['id'], $result['values'], $errors);

            return $this->redirect($form);
        }
        $path = $photo === null ? null : $this->uploads->store($photo);
        try {
            $this->weavers->update($weaver['id'], $result['values'], $path);
        } catch (Throwable $failure) {
            if ($path !== null) {
                $this->uploads->discard($path);
            }
            if (!$failure instanceof AdminActionException) {
                throw $failure;
            }
            $this->feedback('weaver-' . $weaver['id'], $result['values'], [
                $failure->field ?? 'email' => $failure->getMessage(),
            ]);

            return $this->redirect($form);
        }
        $this->flash('success', sprintf('%s was saved.', $result['values']['display_name']));

        return $this->redirect('/admin/weavers');
    }

    public function passwordForm(Request $request, string $id): Response
    {
        $weaver = $this->weavers->find((int) $id);
        abort_if($weaver === null, 404);
        $feedback = $this->takeFeedback('weaver-password-' . $weaver['id']);

        return $this->renderList([
            'type' => 'password',
            'weaver' => $weaver,
            'errors' => $feedback['errors'] ?? [],
        ]);
    }

    public function setPassword(Request $request, string $id): Response
    {
        $weaver = $this->weavers->find((int) $id);
        abort_if($weaver === null, 404);
        $password = self::body($request)['password'] ?? '';
        try {
            $generated = $this->weavers->setPassword($weaver['id'], is_string($password) ? $password : '');
        } catch (AdminActionException $failure) {
            $this->feedback('weaver-password-' . $weaver['id'], [], [
                $failure->field ?? 'password' => $failure->getMessage(),
            ]);

            return $this->redirect('/admin/weavers/' . $weaver['id'] . '/password');
        }
        $this->flash('success', $generated === null
            ? sprintf('The password for %s was changed.', $weaver['display_name'])
            : sprintf(
                'The new temporary password for %s is %s — share it now; it is not shown again.',
                $weaver['display_name'],
                $generated
            ));

        return $this->redirect('/admin/weavers');
    }

    public function deactivateForm(Request $request, string $id): Response
    {
        $weaver = $this->weavers->find((int) $id);

        return $weaver === null || !$weaver['is_active']
            ? $this->notFound()
            : $this->renderList(['type' => 'deactivate', 'weaver' => $weaver]);
    }

    public function deactivate(Request $request, string $id): Response
    {
        return $this->setActive((int) $id, false);
    }

    public function reactivate(Request $request, string $id): Response
    {
        return $this->setActive((int) $id, true);
    }

    private function setActive(int $id, bool $active)
    {
        $weaver = $this->weavers->find($id);
        abort_if($weaver === null, 404);
        $this->weavers->setActive($id, $active);
        $this->flash('success', $active
            ? sprintf('%s can sign in again.', $weaver['display_name'])
            : sprintf('%s was deactivated and can no longer sign in. Their orders are kept.', $weaver['display_name']));

        return $this->redirect('/admin/weavers');
    }

    /** @param array<string, mixed>|null $dialog */
    private function renderList(?array $dialog)
    {
        return $this->page('weavers', [
            'active_nav' => 'weavers',
            'weavers' => $this->weavers->list(),
            'dialog' => $dialog,
            'min_password' => AdminWeaverService::MIN_PASSWORD_LENGTH,
        ]);
    }

    /** @param array<string, mixed>|null $weaver */
    private function renderForm(?array $weaver)
    {
        $feedback = $this->takeFeedback($weaver === null ? 'weaver-new' : 'weaver-' . $weaver['id']);

        return $this->page('weaver-form', [
            'active_nav' => 'weavers',
            'weaver' => $weaver,
            'values' => $feedback['values'] ?? $this->weavers->formValues($weaver),
            'errors' => $feedback['errors'] ?? [],
            'limits' => AdminWeaverService::LIMITS,
            'min_password' => AdminWeaverService::MIN_PASSWORD_LENGTH,
        ]);
    }

    /**
     * @param array<string, string> $errors receives a "photo" error when invalid
     *
     * @return array{bytes: string, extension: string}|null
     */
    private function checkPhoto(Request $request, array &$errors): ?array
    {
        $file = $request->file('photo');
        if (!$file instanceof UploadedFile || !ImageUploadService::provided($file)) {
            return null;
        }
        try {
            return $this->uploads->validate($file);
        } catch (AdminActionException $invalid) {
            $errors['photo'] = $invalid->getMessage();

            return null;
        }
    }

}

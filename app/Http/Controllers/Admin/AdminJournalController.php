<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Services\AdminActionException;
use App\Services\AdminJournalService;
use App\Services\ImageUploadService;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Admin Heritage Journal (R31, R43): article list, plain-text article form
 * page with an optional cover image (…/new, …/{id}/edit), and Publish /
 * Unpublish. Content rules live in AdminJournalService and PlainText.
 */
final class AdminJournalController extends AdminScreen
{
    public function __construct(
        private readonly AdminJournalService $journal,
        private readonly ImageUploadService $uploads,
    ) {
    }

    public function index(Request $request): Response
    {
        return $this->page('journal', [
            'active_nav' => 'journal',
            'articles' => $this->journal->list(),
        ]);
    }

    public function createForm(Request $request): Response
    {
        return $this->renderForm(null);
    }

    public function create(Request $request): Response
    {
        return $this->save($request, null);
    }

    public function editForm(Request $request, string $id): Response
    {
        $article = $this->journal->find((int) $id);

        return $article === null ? $this->notFound() : $this->renderForm($article);
    }

    public function update(Request $request, string $id): Response
    {
        $article = $this->journal->find((int) $id);

        return $article === null ? $this->notFound() : $this->save($request, $article);
    }

    public function publish(Request $request, string $id): Response
    {
        return $this->setStatus((int) $id, true);
    }

    public function unpublish(Request $request, string $id): Response
    {
        return $this->setStatus((int) $id, false);
    }

    /** @param array<string, mixed>|null $article */
    private function save(Request $request, ?array $article)
    {
        $id = $article['id'] ?? null;
        $form = $id === null ? '/admin/journal/new' : '/admin/journal/' . $id . '/edit';
        $key = $id === null ? 'article-new' : 'article-' . $id;
        $result = $this->journal->validate(self::body($request), $id);
        $errors = $result['errors'];
        $cover = null;
        $file = $request->file('cover');
        if ($file instanceof UploadedFile && ImageUploadService::provided($file)) {
            try {
                $cover = $this->uploads->validate($file);
            } catch (AdminActionException $invalid) {
                $errors['cover'] = $invalid->getMessage();
            }
        }
        if ($errors !== []) {
            $this->feedback($key, $result['values'], $errors);

            return $this->redirect($form);
        }
        $path = $cover === null ? null : $this->uploads->store($cover);
        try {
            if ($id === null) {
                $id = $this->journal->create($result['values'], $this->adminId(), $path);
            } else {
                $this->journal->update($id, $result['values'], $this->adminId(), $path);
            }
        } catch (Throwable $failure) {
            if ($path !== null) {
                $this->uploads->discard($path);
            }
            if (!$failure instanceof AdminActionException) {
                throw $failure;
            }
            $this->feedback($key, $result['values'], [$failure->field ?? 'title' => $failure->getMessage()]);

            return $this->redirect($form);
        }
        $this->flash('success', $article === null
            ? sprintf('%s was saved as a draft.', $result['values']['title'])
            : sprintf('%s was saved.', $result['values']['title']));

        return $this->redirect('/admin/journal');
    }

    private function setStatus(int $id, bool $publish)
    {
        $article = $this->journal->find($id);
        abort_if($article === null, 404);
        if ($publish) {
            $this->journal->publish($id, $this->adminId());
        } else {
            $this->journal->unpublish($id, $this->adminId());
        }
        $this->flash('success', $publish
            ? sprintf('%s is published in the Journal.', $article['title'])
            : sprintf('%s is back to draft and hidden from the Journal.', $article['title']));

        return $this->redirect('/admin/journal');
    }

    /** @param array<string, mixed>|null $article */
    private function renderForm(?array $article)
    {
        $feedback = $this->takeFeedback($article === null ? 'article-new' : 'article-' . $article['id']);

        return $this->page('article-form', [
            'active_nav' => 'journal',
            'article' => $article,
            'values' => $feedback['values'] ?? $this->journal->formValues($article),
            'errors' => $feedback['errors'] ?? [],
            'limits' => AdminJournalService::LIMITS,
        ]);
    }

}

<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Services\AdminActionException;
use App\Services\CategoryService;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Admin categories (R41): list, Add/Rename dialogs (…/new, …/{id}/edit) and
 * deactivate/reactivate. Categories are never deleted; one with live
 * products cannot be deactivated (CategoryService).
 */
final class AdminCategoryController extends AdminScreen
{
    public function __construct(
        private readonly CategoryService $categories,
    ) {
    }

    public function index(Request $request): Response
    {
        return $this->render(null);
    }

    public function createForm(Request $request): Response
    {
        $feedback = $this->takeFeedback('category-new');

        return $this->render([
            'category' => null,
            'values' => $feedback['values'] ?? ['name' => ''],
            'errors' => $feedback['errors'] ?? [],
        ]);
    }

    public function create(Request $request): Response
    {
        $result = $this->categories->validate(self::body($request), null);
        if ($result['errors'] !== []) {
            $this->feedback('category-new', $result['values'], $result['errors']);

            return $this->redirect('/admin/categories/new');
        }
        $this->categories->create($result['values']);
        $this->flash('success', sprintf('%s was added.', $result['values']['name']));

        return $this->redirect('/admin/categories');
    }

    public function editForm(Request $request, string $id): Response
    {
        $category = $this->categories->find((int) $id);
        abort_if($category === null, 404);
        $feedback = $this->takeFeedback('category-' . $category['id']);

        return $this->render([
            'category' => $category,
            'values' => $feedback['values'] ?? ['name' => $category['name']],
            'errors' => $feedback['errors'] ?? [],
        ]);
    }

    public function update(Request $request, string $id): Response
    {
        $category = $this->categories->find((int) $id);
        abort_if($category === null, 404);
        $result = $this->categories->validate(self::body($request), $category['id']);
        if ($result['errors'] !== []) {
            $this->feedback('category-' . $category['id'], $result['values'], $result['errors']);

            return $this->redirect('/admin/categories/' . $category['id'] . '/edit');
        }
        $this->categories->rename($category['id'], $result['values']);
        $this->flash('success', sprintf('%s was renamed to %s.', $category['name'], $result['values']['name']));

        return $this->redirect('/admin/categories');
    }

    public function deactivate(Request $request, string $id): Response
    {
        $category = $this->categories->find((int) $id);
        abort_if($category === null, 404);
        try {
            $this->categories->deactivate($category['id']);
            $this->flash(
                'success',
                sprintf('%s was deactivated and left the catalog filter.', $category['name'])
            );
        } catch (AdminActionException $failure) {
            $this->flash('error', $failure->getMessage());
        }

        return $this->redirect('/admin/categories');
    }

    public function reactivate(Request $request, string $id): Response
    {
        $category = $this->categories->find((int) $id);
        abort_if($category === null, 404);
        $this->categories->reactivate($category['id']);
        $this->flash('success', sprintf('%s can be used for products again.', $category['name']));

        return $this->redirect('/admin/categories');
    }

    /** @param array<string, mixed>|null $dialog */
    private function render(?array $dialog)
    {
        return $this->page('categories', [
            'active_nav' => 'categories',
            'categories' => $this->categories->list(),
            'dialog' => $dialog,
            'max_name' => CategoryService::MAX_NAME_LENGTH,
        ]);
    }

}

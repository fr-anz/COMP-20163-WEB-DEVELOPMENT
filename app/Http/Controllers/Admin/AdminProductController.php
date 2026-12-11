<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Jobs\GenerateBagModel;
use App\Services\AdminActionException;
use App\Services\AdminProductService;
use App\Services\BagModelService;
use App\Services\ImageUploadService;
use App\Services\StockService;
use App\Support\Catalog;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Admin products (R20, R23), listing approval (R40) and inventory/stock
 * adjustments (R21, R18).
 *
 * Dialogs from the published admin reference open over their list page at
 * their own URLs (…/new, …/edit, …/archive, …/adjust, …/review): the list
 * page is rendered with a `dialog` prop. The list's q/stock filters travel
 * in each dialog URL and form action so closing or saving returns to the
 * same filtered list.
 */
final class AdminProductController extends AdminScreen
{
    public function __construct(
        private readonly AdminProductService $products,
        private readonly StockService $stock,
        private readonly ImageUploadService $uploads,
        private readonly BagModelService $models,
    ) {
    }

    public function index(Request $request): Response
    {
        return $this->renderProducts($request, null);
    }

    public function createForm(Request $request): Response
    {
        $feedback = $this->takeFeedback('product-new');

        return $this->renderProducts($request, [
            'type' => 'product',
            'product' => null,
            'values' => $feedback['values'] ?? $this->products->formValues(null),
            'errors' => $feedback['errors'] ?? [],
            'message' => $feedback['message'] ?? null,
        ]);
    }

    public function create(Request $request): Response
    {
        $result = $this->products->validate(self::body($request), null);
        $values = $result['values'];
        $errors = $result['errors'];
        $file = $request->file('image');
        $file = $file instanceof UploadedFile ? $file : null;
        $image = $this->checkImage($file, $errors);
        if ($image === null && !isset($errors['image']) && $values['demo_image'] === '') {
            $errors['image'] = 'Upload an image or choose a demo illustration.';
        }
        $form = '/admin/products/new' . $this->query($request);
        if ($errors !== []) {
            $this->feedback('product-new', $values, $errors);

            return $this->redirect($form);
        }

        $path = $image === null ? $values['demo_image'] : $this->uploads->store($image);
        try {
            $productId = $this->products->create($values, $path, $this->adminId());
        } catch (Throwable $failure) {
            if ($image !== null) {
                $this->uploads->discard($path);
            }
            if (!$failure instanceof AdminActionException) {
                throw $failure;
            }
            $this->feedback('product-new', $values, [$failure->field ?? 'name' => $failure->getMessage()]);

            return $this->redirect($form);
        }
        GenerateBagModel::afterSave($productId);
        $this->flash('success', sprintf(
            '%s was added with %d in stock.',
            $values['name'],
            (int) $values['stock']
        ));

        return $this->redirect('/admin/products' . $this->query($request));
    }

    public function editForm(Request $request, string $id): Response
    {
        $product = $this->products->find((int) $id);
        abort_if($product === null, 404);
        $feedback = $this->takeFeedback('product-' . $product['id']);

        return $this->renderProducts($request, [
            'type' => 'product',
            'product' => $product,
            'values' => $feedback['values'] ?? $this->products->formValues($product),
            'errors' => $feedback['errors'] ?? [],
            'message' => $feedback['message'] ?? null,
        ]);
    }

    public function update(Request $request, string $id): Response
    {
        $product = $this->products->find((int) $id);
        abort_if($product === null, 404);
        $result = $this->products->validate(self::body($request), $product['id']);
        $values = $result['values'];
        $errors = $result['errors'];
        $file = $request->file('image');
        $image = $this->checkImage($file instanceof UploadedFile ? $file : null, $errors);
        $form = '/admin/products/' . $product['id'] . '/edit' . $this->query($request);
        if ($errors !== []) {
            $this->feedback('product-' . $product['id'], $values, $errors);

            return $this->redirect($form);
        }

        $path = $image === null ? ($values['demo_image'] === '' ? null : $values['demo_image'])
            : $this->uploads->store($image);
        try {
            $this->products->update($product['id'], $values, $path);
        } catch (Throwable $failure) {
            if ($image !== null && $path !== null) {
                $this->uploads->discard($path);
            }
            if (!$failure instanceof AdminActionException) {
                throw $failure;
            }
            $this->feedback('product-' . $product['id'], $values, [
                $failure->field ?? 'name' => $failure->getMessage(),
            ]);

            return $this->redirect($form);
        }
        GenerateBagModel::afterSave($product['id']);
        $this->flash('success', sprintf('%s was saved.', $values['name']));

        return $this->redirect('/admin/products' . $this->query($request));
    }

    public function archiveForm(Request $request, string $id): Response
    {
        $product = $this->products->find((int) $id);
        abort_if($product === null, 404);

        return $this->renderProducts($request, ['type' => 'archive', 'product' => $product]);
    }

    public function archive(Request $request, string $id): Response
    {
        return $this->setActive($request, (int) $id, false);
    }

    public function restore(Request $request, string $id): Response
    {
        return $this->setActive($request, (int) $id, true);
    }

    public function deleteForm(Request $request, string $id): Response
    {
        $product = $this->products->find((int) $id);
        abort_if($product === null, 404);

        return $this->renderProducts($request, ['type' => 'delete', 'product' => $product]);
    }

    public function delete(Request $request, string $id): Response
    {
        $product = $this->products->find((int) $id);
        abort_if($product === null, 404);
        try {
            $deleted = $this->products->delete($product['id']);
            foreach ($deleted['orphan_images'] as $path) {
                $this->uploads->discard($path);
            }
            $this->models->delete($deleted['slug']);
            $this->flash('success', sprintf('%s was permanently deleted.', $deleted['name']));
        } catch (AdminActionException $failure) {
            $this->flash('error', $failure->getMessage());
        }

        return $this->redirect('/admin/products' . $this->query($request));
    }

    /** Approves a weaver's pending listing (R40): it goes live in the storefront. */
    public function approve(Request $request, string $id): Response
    {
        $product = $this->products->find((int) $id);
        abort_if($product === null, 404);
        try {
            $this->products->approve($product['id']);
            $this->flash('success', sprintf('%s was approved and is now in the storefront.', $product['name']));
        } catch (AdminActionException $failure) {
            $this->flash('error', $failure->getMessage());
        }

        return $this->redirect('/admin/products' . $this->query($request));
    }

    public function deactivateForm(Request $request, string $id): Response
    {
        $product = $this->products->find((int) $id);
        abort_if($product === null, 404);

        return $this->renderProducts($request, ['type' => 'deactivate', 'product' => $product]);
    }

    /** Deactivates a pending or active listing (R40); Restore brings it back. */
    public function deactivate(Request $request, string $id): Response
    {
        $product = $this->products->find((int) $id);
        abort_if($product === null, 404);
        try {
            $this->products->deactivateListing($product['id']);
            $this->flash('success', sprintf(
                '%s was deactivated and hidden from the storefront. The weaver can no longer edit it.',
                $product['name']
            ));
        } catch (AdminActionException $failure) {
            $this->flash('error', $failure->getMessage());
        }

        return $this->redirect('/admin/products' . $this->query($request));
    }

    public function inventory(Request $request): Response
    {
        return $this->renderInventory($request, null);
    }

    public function adjustForm(Request $request, string $id): Response
    {
        $product = $this->products->find((int) $id);
        abort_if($product === null, 404);
        $feedback = $this->takeFeedback('adjust-' . $product['id']);
        $query = $request->query();

        return $this->renderInventory($request, [
            'type' => 'adjust',
            'product' => $product,
            'values' => $feedback['values'] ?? [
                'change' => is_string($query['change'] ?? null) ? $query['change'] : '0',
                'reason' => is_string($query['reason'] ?? null) ? $query['reason'] : '',
                'note' => is_string($query['note'] ?? null) ? $query['note'] : '',
            ],
            'errors' => $feedback['errors'] ?? [],
        ]);
    }

    public function review(Request $request, string $id): Response
    {
        $product = $this->products->find((int) $id);
        abort_if($product === null, 404);
        $query = $request->query();
        $values = [
            'change' => is_string($query['change'] ?? null) ? $query['change'] : '',
            'reason' => is_string($query['reason'] ?? null) ? $query['reason'] : '',
            'note' => is_string($query['note'] ?? null) ? $query['note'] : '',
        ];
        try {
            $preview = $this->stock->preview($product['id'], $values['change'], $values['reason'], $values['note']);
        } catch (AdminActionException $invalid) {
            return $this->renderInventory($request, [
                'type' => 'adjust',
                'product' => $product,
                'values' => $values,
                'errors' => [$invalid->field ?? 'change' => $invalid->getMessage()],
            ]);
        }

        return $this->renderInventory($request, [
            'type' => 'review',
            'product' => $product,
            'values' => $values,
            'preview' => $preview,
        ]);
    }

    public function adjust(Request $request, string $id): Response
    {
        $id = (int) $id;
        $body = self::body($request);
        $values = [
            'change' => is_string($body['change'] ?? null) ? $body['change'] : '',
            'reason' => is_string($body['reason'] ?? null) ? $body['reason'] : '',
            'note' => is_string($body['note'] ?? null) ? $body['note'] : '',
        ];
        $expected = is_string($body['expected_stock'] ?? null) && ctype_digit($body['expected_stock'])
            ? (int) $body['expected_stock'] : -1;
        $list = $this->listQuery($request);
        try {
            $result = $this->stock->adjust(
                $id,
                $expected,
                $values['change'],
                $values['reason'],
                $values['note'],
                $this->adminId()
            );
        } catch (AdminActionException $failure) {
            if (isset($failure->context['current_stock'])) {
                // Re-review against the new live stock instead of applying blindly.
                $this->flash('error', $failure->getMessage());

                return $this->redirect('/admin/inventory/' . $id . '/review?'
                    . http_build_query(array_merge($values, $list)));
            }
            if ($failure->field === null) {
                $this->flash('error', $failure->getMessage());

                return $this->redirect('/admin/inventory' . $this->query($request));
            }
            $this->feedback('adjust-' . $id, $values, [$failure->field => $failure->getMessage()]);

            return $this->redirect('/admin/inventory/' . $id . '/adjust' . $this->query($request));
        }
        $product = $this->products->find($id);
        $this->flash('success', sprintf(
            'Stock for %s changed from %d to %d. The change is in the stock audit.',
            $product['name'] ?? 'the product',
            $result['old_stock'],
            $result['new_stock']
        ));

        return $this->redirect('/admin/inventory' . $this->query($request));
    }

    /**
     * @param array<string, string> $errors receives an "image" error when invalid
     *
     * @return array{bytes: string, extension: string}|null
     */
    private function checkImage(?UploadedFile $file, array &$errors): ?array
    {
        if (!ImageUploadService::provided($file)) {
            return null;
        }
        try {
            return $this->uploads->validate($file);
        } catch (AdminActionException $invalid) {
            $errors['image'] = $invalid->getMessage();

            return null;
        }
    }

    private function setActive(
        Request $request,
        int $id,
        bool $active
    ) {
        $product = $this->products->find($id);
        abort_if($product === null, 404);
        $this->products->setActive($id, $active);
        $this->flash('success', $active
            ? sprintf('%s is visible in the storefront again.', $product['name'])
            : sprintf('%s was archived and hidden from the storefront. Order history is kept.', $product['name']));

        return $this->redirect('/admin/products' . $this->query($request));
    }

    /**
     * @param array<string, mixed>|null $dialog
     */
    private function renderProducts(Request $request, ?array $dialog)
    {
        return $this->page('products', array_merge(
            $this->products->list($request->query()),
            [
                'active_nav' => 'products',
                'list_query' => $this->query($request),
                'dialog' => $dialog,
                'options' => $this->options(is_array($dialog['product'] ?? null) ? $dialog['product'] : null),
            ]
        ));
    }

    /**
     * @param array<string, mixed>|null $dialog
     */
    private function renderInventory(Request $request, ?array $dialog)
    {
        return $this->page('inventory', array_merge(
            $this->products->list($request->query()),
            [
                'active_nav' => 'inventory',
                'list_query' => $this->query($request),
                'dialog' => $dialog,
                'reasons' => StockService::REASONS,
            ]
        ));
    }

    /**
     * @param array<string, mixed>|null $product the product being edited (keeps its current weaver/category)
     *
     * @return array<string, mixed>
     */
    private function options(?array $product): array
    {
        return [
            'weavers' => self::pairs($this->products->weaverOptions($product['weaver_id'] ?? null)),
            'categories' => self::pairs($this->products->categoryOptions($product['category_id'] ?? null)),
            'fibers' => array_combine(Catalog::FIBERS, array_map('ucfirst', Catalog::FIBERS)),
            'shapes' => AdminProductService::SHAPES,
            'handle_styles' => AdminProductService::HANDLE_STYLES,
            'materials' => AdminProductService::MATERIALS,
            'linings' => AdminProductService::LININGS,
            'pockets' => AdminProductService::POCKETS,
            'demo_images' => $this->products->demoImages(),
        ];
    }

    /**
     * The list filters to carry through dialogs and redirects.
     *
     * @return array<string, string>
     */
    private function listQuery(Request $request): array
    {
        $query = $request->query();
        $kept = [];
        if (is_string($query['q'] ?? null) && trim($query['q']) !== '') {
            $kept['q'] = trim($query['q']);
        }
        if (
            is_string($query['stock'] ?? null) && in_array($query['stock'], AdminProductService::STOCK_FILTERS, true)
            && $query['stock'] !== 'all'
        ) {
            $kept['stock'] = $query['stock'];
        }

        return $kept;
    }

    private function query(Request $request): string
    {
        $kept = $this->listQuery($request);

        return $kept === [] ? '' : '?' . http_build_query($kept);
    }


    /**
     * Options keyed by numeric id as [id, label] pairs: a JSON object would
     * re-sort numeric keys in the browser and lose the service's order.
     *
     * @param array<int|string, string> $options
     * @return list<array{0: string, 1: string}>
     */
    private static function pairs(array $options): array
    {
        $pairs = [];
        foreach ($options as $key => $label) {
            $pairs[] = [(string) $key, $label];
        }

        return $pairs;
    }
}

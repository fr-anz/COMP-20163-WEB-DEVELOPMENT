<?php

declare(strict_types=1);

namespace App\Services;

use App\Support\Catalog;
use App\Support\PlainText;
use PDO;
use PDOException;
use Throwable;

/**
 * Administrator product management (PRD R20, R23, R29, R40).
 *
 * Every product belongs to a weaver: new products need an active, real
 * weaver (never the inactive placeholder, which only keeps upgraded v1 and
 * unassigned products until an admin reassigns them) and an active
 * category. Heritage fields (fiber, community, region, technique, story)
 * are plain text (N2). The 3D config is optional: without it three_config
 * is NULL and the storefront omits the viewer (R4). Weaver listings start
 * pending_review and are approved (→ active) or deactivated here.
 *
 * Products are created, edited and archived (listing_status) — never deleted,
 * so order items keep their product. Prices are entered in pesos and stored
 * as exact integer centavos without floating point. Stock is set once on
 * creation (audited as initial_stock); afterwards it changes only through
 * StockService so every change is audited. The procedural 3D config is
 * built from an allowlist of shapes, handles, materials, linings and
 * pockets that the viewer understands, plus validated hex colors.
 */
final class AdminProductService
{
    public const CATEGORIES = Catalog::CATEGORIES;
    public const SHAPES = ['tote' => 'Tote', 'satchel' => 'Satchel', 'sling' => 'Sling', 'clutch' => 'Clutch'];
    /** Handle styles bagFactory.js actually builds for each shape (or none). */
    public const SHAPE_HANDLES = [
        'tote' => ['double_handles', 'none'],
        'satchel' => ['top_handle', 'none'],
        'sling' => ['top_handle', 'crossbody_strap', 'none'],
        'clutch' => ['none'],
    ];
    public const HANDLE_STYLES = [
        'double_handles' => 'Double handles',
        'top_handle' => 'Top handle',
        'crossbody_strap' => 'Crossbody strap',
        'none' => 'No handle',
    ];
    /** Native fibers first; the v1 looks stay so older products remain editable. */
    public const MATERIALS = [
        'buri' => 'Buri', 'pandan' => 'Pandan', 'tikog' => 'Tikog', 'abaca' => 'Abaca',
        'rattan' => 'Rattan-style weave', 'canvas' => 'Canvas', 'leather' => 'Leather-style',
    ];
    public const LININGS = ['cotton' => 'Cotton', 'canvas' => 'Canvas'];
    public const POCKETS = [
        'interior_zip' => 'Interior zip pocket',
        'slip_pocket' => 'Slip pocket',
        'interior_slip' => 'Interior slip',
        'bottle_slip' => 'Bottle slip',
        'pen_slip' => 'Pen slip',
        'divider_pocket' => 'Divider pocket',
        'back_slip' => 'Back slip',
        'key_leash' => 'Key leash',
        'exterior_zip' => 'Exterior zip (outside, not modeled inside)',
    ];
    public const STOCK_FILTERS = ['all', 'in', 'low', 'out', 'pending', 'archived'];
    /** Heritage text field => maximum length (as WeaverProductService). */
    public const HERITAGE_LIMITS = ['community' => 120, 'region' => 120, 'technique' => 120, 'story' => 4000];
    public const DEFAULT_ORIGIN = 'Handwoven in the Philippines';
    public const DEFAULT_MATERIALS = '';
    public const MAX_PRICE_CENTAVOS = 99_999_999;
    public const MAX_STOCK = 9999;

    public function __construct(private readonly PDO $pdo, private readonly string $publicDir)
    {
    }

    /**
     * Products for the admin tables, including archived ones.
     *
     * @param array<string, mixed> $filters q (name/SKU text), stock (STOCK_FILTERS)
     *
     * @return array{products: list<array<string, mixed>>, q: string, stock: string}
     */
    public function list(array $filters = []): array
    {
        $q = is_string($filters['q'] ?? null) ? trim($filters['q']) : '';
        $stock = is_string($filters['stock'] ?? null) && in_array($filters['stock'], self::STOCK_FILTERS, true)
            ? $filters['stock'] : 'all';

        $conditions = [];
        $parameters = [];
        if ($q !== '') {
            $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $q) . '%';
            $conditions[] = "(p.name LIKE :q_name ESCAPE '\\' OR p.sku LIKE :q_sku ESCAPE '\\')";
            $parameters['q_name'] = $like;
            $parameters['q_sku'] = $like;
        }
        $conditions[] = match ($stock) {
            'in' => "p.listing_status = 'active' AND p.stock > p.low_stock_threshold",
            'low' => "p.listing_status = 'active' AND p.stock > 0 AND p.stock <= p.low_stock_threshold",
            'out' => "p.listing_status = 'active' AND p.stock = 0",
            'pending' => "p.listing_status = 'pending_review'",
            'archived' => "p.listing_status IN ('archived', 'deactivated')",
            default => '1 = 1',
        };

        $statement = $this->pdo->prepare(
            'SELECT p.id, p.sku, p.slug, p.name, p.category, p.price_centavos, p.stock,
                    p.low_stock_threshold, p.listing_status = \'active\' AS is_active, p.listing_status,
                    w.display_name AS weaver_name,
                    (SELECT pi.path FROM product_images pi WHERE pi.product_id = p.id
                     ORDER BY pi.is_primary DESC, pi.sort_order ASC, pi.id ASC LIMIT 1) AS image_path
             FROM products p LEFT JOIN weavers w ON w.id = p.weaver_id
             WHERE ' . implode(' AND ', $conditions) . '
             ORDER BY is_active DESC, p.id ASC'
        );
        $statement->execute($parameters);

        return [
            'products' => array_map(static fn (array $row): array => [
                'id' => (int) $row['id'],
                'sku' => (string) $row['sku'],
                'slug' => (string) $row['slug'],
                'name' => (string) $row['name'],
                'category' => (string) $row['category'],
                'price_centavos' => (int) $row['price_centavos'],
                'stock' => (int) $row['stock'],
                'low_stock_threshold' => (int) $row['low_stock_threshold'],
                'is_active' => (int) $row['is_active'] === 1,
                'listing_status' => (string) $row['listing_status'],
                'weaver_name' => (string) ($row['weaver_name'] ?? ''),
                'image_path' => $row['image_path'] === null ? null : (string) $row['image_path'],
            ], $statement->fetchAll()),
            'q' => $q,
            'stock' => $stock,
        ];
    }

    /**
     * Dashboard inventory metrics plus active low-stock products and products
     * still owned by the placeholder weaver (SDD §15.9).
     *
     * @return array{active: int, units: int, low_or_out: int, thresholds: list<int>,
     *     low_stock: list<array<string, mixed>>, unassigned: list<array{id: int, name: string}>}
     */
    public function metrics(): array
    {
        $totals = $this->pdo->query(
            "SELECT COUNT(*) AS active, COALESCE(SUM(stock), 0) AS units,
                    COALESCE(SUM(stock <= low_stock_threshold), 0) AS low_or_out
             FROM products WHERE listing_status = 'active'"
        )->fetch();
        $pending = (int) $this->pdo->query(
            "SELECT COUNT(*) FROM products WHERE listing_status = 'pending_review'"
        )->fetchColumn();
        $thresholds = $this->pdo->query(
            "SELECT DISTINCT low_stock_threshold FROM products WHERE listing_status = 'active' ORDER BY 1"
        )->fetchAll(PDO::FETCH_COLUMN);
        $low = $this->pdo->query(
            "SELECT id, name, stock, low_stock_threshold FROM products
             WHERE listing_status = 'active' AND stock <= low_stock_threshold ORDER BY stock ASC, id ASC"
        )->fetchAll();
        $unassigned = $this->pdo->prepare(
            'SELECT p.id, p.name FROM products p JOIN weavers w ON w.id = p.weaver_id
             WHERE w.slug = ? ORDER BY p.id ASC'
        );
        $unassigned->execute([Catalog::PLACEHOLDER_WEAVER_SLUG]);

        return [
            'active' => (int) $totals['active'],
            'units' => (int) $totals['units'],
            'low_or_out' => (int) $totals['low_or_out'],
            'pending_review' => $pending,
            'thresholds' => array_map('intval', $thresholds),
            'low_stock' => array_map(static fn (array $row): array => [
                'id' => (int) $row['id'],
                'name' => (string) $row['name'],
                'stock' => (int) $row['stock'],
                'low_stock_threshold' => (int) $row['low_stock_threshold'],
            ], $low),
            'unassigned' => array_map(
                static fn (array $row): array => ['id' => (int) $row['id'], 'name' => (string) $row['name']],
                $unassigned->fetchAll()
            ),
        ];
    }

    /**
     * One product (active or archived) with decoded JSON and images.
     *
     * @return array<string, mixed>|null
     */
    public function find(int $id): ?array
    {
        $statement = $this->pdo->prepare('SELECT * FROM products WHERE id = ?');
        $statement->execute([$id]);
        $row = $statement->fetch();
        if ($row === false) {
            return null;
        }
        $images = $this->pdo->prepare(
            'SELECT id, path, is_primary FROM product_images WHERE product_id = ?
             ORDER BY is_primary DESC, sort_order ASC, id ASC'
        );
        $images->execute([$id]);
        $orders = $this->pdo->prepare('SELECT COUNT(*) FROM order_items WHERE product_id = ?');
        $orders->execute([$id]);
        $dimensions = json_decode((string) $row['dimensions'], true);
        $config = $row['three_config'] === null ? null : json_decode((string) $row['three_config'], true);

        return [
            'id' => (int) $row['id'],
            'sku' => (string) $row['sku'],
            'slug' => (string) $row['slug'],
            'name' => (string) $row['name'],
            'weaver_id' => (int) $row['weaver_id'],
            'category_id' => (int) $row['category_id'],
            'category' => (string) $row['category'],
            'description' => (string) $row['description'],
            'fiber' => (string) $row['fiber'],
            'community' => (string) $row['community'],
            'region' => (string) $row['region'],
            'technique' => (string) $row['technique'],
            'story' => (string) $row['story'],
            'materials' => (string) $row['materials'],
            'place_of_make' => (string) $row['place_of_make'],
            'price_centavos' => (int) $row['price_centavos'],
            'stock' => (int) $row['stock'],
            'low_stock_threshold' => (int) $row['low_stock_threshold'],
            'dimensions' => is_array($dimensions) ? $dimensions : [],
            'three_config' => is_array($config) ? $config : [],
            'has_3d' => is_array($config),
            'is_active' => $row['listing_status'] === 'active',
            'listing_status' => (string) $row['listing_status'],
            'order_count' => (int) $orders->fetchColumn(),
            'images' => $images->fetchAll(),
        ];
    }

    /**
     * Form values for an existing product (or defaults for a new one), in
     * the same shape validate() accepts and returns.
     *
     * @param array<string, mixed>|null $product
     *
     * @return array<string, mixed>
     */
    public function formValues(?array $product): array
    {
        $demo = $this->demoImages();
        if ($product === null) {
            return [
                'name' => '', 'sku' => '', 'weaver_id' => '', 'category_id' => '', 'description' => '',
                'fiber' => 'other', 'community' => '', 'region' => '', 'technique' => '', 'story' => '',
                'has_3d' => true,
                'materials' => self::DEFAULT_MATERIALS, 'place_of_make' => self::DEFAULT_ORIGIN,
                'price' => '', 'stock' => '0', 'low_stock_threshold' => '3',
                'width' => '', 'height' => '', 'depth' => '',
                'shape' => 'tote', 'handle_style' => 'double_handles', 'material' => 'canvas',
                'lining' => 'cotton', 'color_body' => '#C9A47A', 'color_trim' => '#6D5A4B',
                'color_lining' => '#F3E7D3', 'pockets' => ['interior_zip'],
                'demo_image' => $demo[0] ?? '',
            ];
        }
        $config = $product['three_config'];
        $dimensions = $product['dimensions'];

        return [
            'name' => $product['name'], 'sku' => $product['sku'],
            'weaver_id' => (string) $product['weaver_id'], 'category_id' => (string) $product['category_id'],
            'description' => $product['description'], 'materials' => $product['materials'],
            'fiber' => $product['fiber'], 'community' => $product['community'], 'region' => $product['region'],
            'technique' => $product['technique'], 'story' => $product['story'], 'has_3d' => $product['has_3d'],
            'place_of_make' => $product['place_of_make'],
            'price' => self::formatPesos($product['price_centavos']),
            'stock' => (string) $product['stock'],
            'low_stock_threshold' => (string) $product['low_stock_threshold'],
            'width' => (string) ($dimensions['width'] ?? ''), 'height' => (string) ($dimensions['height'] ?? ''),
            'depth' => (string) ($dimensions['depth'] ?? ''),
            'shape' => (string) ($config['shape'] ?? 'tote'),
            'handle_style' => (string) ($config['handle_style'] ?? 'none'),
            'material' => (string) ($config['material'] ?? 'canvas'),
            'lining' => (string) ($config['lining'] ?? 'cotton'),
            'color_body' => (string) ($config['colors']['body'] ?? '#C9A47A'),
            'color_trim' => (string) ($config['colors']['trim'] ?? '#6D5A4B'),
            'color_lining' => (string) ($config['colors']['lining'] ?? '#F3E7D3'),
            'pockets' => is_array($config['pockets'] ?? null) ? array_values($config['pockets']) : [],
            'demo_image' => '',
        ];
    }

    /**
     * Validates submitted form fields. Stock is only read when creating.
     *
     * @param array<string, mixed> $input
     *
     * @return array{values: array<string, mixed>, errors: array<string, string>}
     */
    public function validate(array $input, ?int $productId): array
    {
        $creating = $productId === null;
        $text = static fn (string $key): string => is_string($input[$key] ?? null)
            ? trim(str_replace("\r\n", "\n", $input[$key])) : '';
        $values = [];
        $errors = [];

        $values['name'] = preg_replace('/\s+/u', ' ', $text('name')) ?? '';
        if ($values['name'] === '' || mb_strlen($values['name']) > 80) {
            $errors['name'] = 'Enter a product name of up to 80 characters.';
        }

        $values['sku'] = strtoupper($text('sku'));
        if (preg_match('/^[A-Z0-9][A-Z0-9-]{2,31}$/', $values['sku']) !== 1) {
            $errors['sku'] = 'Use 3–32 letters, numbers or hyphens, e.g. HBI-TOT-011.';
        } elseif ($this->skuTaken($values['sku'], $productId)) {
            $errors['sku'] = 'Another product already uses this SKU.';
        }

        $current = $productId === null ? null : $this->find($productId);
        $values['weaver_id'] = $text('weaver_id');
        if (
            !ctype_digit($values['weaver_id'])
            || !array_key_exists((int) $values['weaver_id'], $this->weaverOptions($current['weaver_id'] ?? null))
        ) {
            $errors['weaver_id'] = 'Choose the weaver who made this bag.';
        }
        $values['category_id'] = $text('category_id');
        $categories = $this->categoryOptions($current['category_id'] ?? null);
        if (!ctype_digit($values['category_id']) || !isset($categories[(int) $values['category_id']])) {
            $errors['category_id'] = 'Choose a category.';
        } else {
            $values['category'] = $categories[(int) $values['category_id']];
        }
        $values['fiber'] = $text('fiber');
        if (!in_array($values['fiber'], Catalog::FIBERS, true)) {
            $errors['fiber'] = 'Choose one of the listed fibers.';
        }
        foreach (self::HERITAGE_LIMITS as $key => $limit) {
            $values[$key] = $key === 'story'
                ? PlainText::paragraphs($text($key))
                : trim((string) preg_replace('/\s+/u', ' ', $text($key)));
            if (mb_strlen($values[$key]) > $limit) {
                $errors[$key] = sprintf('Keep this under %s characters.', number_format($limit));
            } elseif (PlainText::hasMarkup($values[$key])) {
                $errors[$key] = 'Use plain text; HTML tags are not allowed.';
            }
        }

        $values['description'] = $text('description');
        if (mb_strlen($values['description']) > 2000) {
            $errors['description'] = 'Keep the description under 2,000 characters.';
        } elseif (PlainText::hasMarkup($values['description'])) {
            $errors['description'] = 'Use plain text; HTML tags are not allowed.';
        }
        foreach (['materials' => 'materials label', 'place_of_make' => 'place-of-make label'] as $key => $label) {
            $values[$key] = preg_replace('/\s+/u', ' ', $text($key)) ?? '';
            if ($values[$key] === '' || mb_strlen($values[$key]) > 200) {
                $errors[$key] = sprintf('Enter a %s of up to 200 characters.', $label);
            }
        }

        $values['price'] = $text('price');
        $values['price_centavos'] = self::parsePesos($values['price']);
        if ($values['price_centavos'] === null) {
            $errors['price'] = 'Enter a price in pesos, e.g. 1650 or 1,650.50.';
        }

        if ($creating) {
            $values['stock'] = $text('stock');
            if (preg_match('/^\d{1,4}$/', $values['stock']) !== 1) {
                $errors['stock'] = sprintf('Enter starting stock from 0 to %d.', self::MAX_STOCK);
            }
        }
        $values['low_stock_threshold'] = $text('low_stock_threshold');
        if (preg_match('/^\d{1,2}$/', $values['low_stock_threshold']) !== 1) {
            $errors['low_stock_threshold'] = 'Enter a threshold from 0 to 99.';
        }

        foreach (['width', 'height', 'depth'] as $key) {
            $values[$key] = $text($key);
            $centimetres = (int) $values[$key];
            if (preg_match('/^\d{1,3}$/', $values[$key]) !== 1 || $centimetres < 1 || $centimetres > 200) {
                $errors[$key] = 'Enter whole centimetres from 1 to 200.';
            }
        }

        $values['has_3d'] = ($input['has_3d'] ?? '') === '1';
        $modelErrors = [];
        foreach (
            [
                'shape' => self::SHAPES,
                'handle_style' => self::HANDLE_STYLES,
                'material' => self::MATERIALS,
                'lining' => self::LININGS,
            ] as $key => $allowed
        ) {
            $values[$key] = $text($key);
            if (!isset($allowed[$values[$key]])) {
                $modelErrors[$key] = 'Choose one of the listed options.';
            }
        }
        if (
            !isset($modelErrors['shape']) && !isset($modelErrors['handle_style'])
            && !in_array($values['handle_style'], self::SHAPE_HANDLES[$values['shape']], true)
        ) {
            $modelErrors['handle_style'] = sprintf(
                'A %s model supports: %s.',
                strtolower(self::SHAPES[$values['shape']]),
                implode(' or ', array_map(
                    static fn (string $style): string => strtolower(self::HANDLE_STYLES[$style]),
                    self::SHAPE_HANDLES[$values['shape']]
                ))
            );
        }
        foreach (['color_body', 'color_trim', 'color_lining'] as $key) {
            $values[$key] = strtoupper($text($key));
            if (preg_match('/^#[0-9A-F]{6}$/', $values[$key]) !== 1) {
                $modelErrors[$key] = 'Use a hex colour such as #C9A47A.';
            }
        }
        $pockets = is_array($input['pockets'] ?? null) ? $input['pockets'] : [];
        $values['pockets'] = array_values(array_intersect(array_keys(self::POCKETS), $pockets));
        if (count($values['pockets']) !== count(array_unique(array_filter($pockets, 'is_string')))) {
            $modelErrors['pockets'] = 'Choose pockets from the list.';
        }

        if ($values['has_3d']) {
            $errors += $modelErrors;
        }

        $values['demo_image'] = $text('demo_image');
        if ($values['demo_image'] !== '' && !in_array($values['demo_image'], $this->demoImages(), true)) {
            $errors['demo_image'] = 'Choose one of the existing illustrations.';
        }

        return ['values' => $values, 'errors' => $errors];
    }

    /**
     * Inserts a validated product, its first image and the initial-stock
     * audit row in one transaction.
     *
     * @param array<string, mixed> $values validate()['values'] without errors
     */
    public function create(array $values, string $imagePath, int $adminId): int
    {
        return $this->transaction(function () use ($values, $imagePath, $adminId): int {
            $stock = (int) $values['stock'];
            $this->pdo->prepare(
                "INSERT INTO products (sku, slug, name, weaver_id, category_id, category, description, materials,
                     place_of_make, fiber, community, region, technique, story, price_centavos, stock,
                     low_stock_threshold, dimensions, three_config, listing_status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')"
            )->execute([
                $values['sku'], $this->uniqueSlug($values['name']), $values['name'], (int) $values['weaver_id'],
                (int) $values['category_id'], $values['category'], $values['description'], $values['materials'],
                $values['place_of_make'], $values['fiber'], $values['community'], $values['region'],
                $values['technique'], $values['story'], $values['price_centavos'], $stock,
                (int) $values['low_stock_threshold'], $this->dimensionsJson($values),
                $values['has_3d'] ? $this->configJson($values) : null,
            ]);
            $id = (int) $this->pdo->lastInsertId();
            $this->pdo->prepare(
                'INSERT INTO product_images (product_id, path, sort_order, is_primary) VALUES (?, ?, 0, 1)'
            )->execute([$id, $imagePath]);
            if ($stock > 0) {
                $this->pdo->prepare(
                    "INSERT INTO stock_audit (product_id, admin_id, old_stock, new_stock, reason)
                     VALUES (?, ?, 0, ?, 'initial_stock')"
                )->execute([$id, $adminId, $stock]);
            }

            return $id;
        });
    }

    /**
     * Updates everything except stock; an optional new image replaces the product's photo.
     *
     * @param array<string, mixed> $values validate()['values'] without errors
     */
    public function update(int $id, array $values, ?string $newImagePath): void
    {
        $this->transaction(function () use ($id, $values, $newImagePath): void {
            $current = $this->pdo->prepare('SELECT three_config FROM products WHERE id = ?');
            $current->execute([$id]);
            $stored = $current->fetchColumn();
            $existing = is_string($stored) ? json_decode($stored, true) : null;
            $update = $this->pdo->prepare(
                "UPDATE products SET sku = ?, name = ?, weaver_id = ?, category_id = ?, category = ?,
                     description = ?, materials = ?, place_of_make = ?, fiber = ?, community = ?, region = ?,
                     technique = ?, story = ?, price_centavos = ?, low_stock_threshold = ?, dimensions = ?,
                     three_config = ?, updated_at = datetime('now')
                 WHERE id = ?"
            );
            $update->execute([
                $values['sku'], $values['name'], (int) $values['weaver_id'], (int) $values['category_id'],
                $values['category'], $values['description'], $values['materials'], $values['place_of_make'],
                $values['fiber'], $values['community'], $values['region'], $values['technique'], $values['story'],
                $values['price_centavos'], (int) $values['low_stock_threshold'], $this->dimensionsJson($values),
                $values['has_3d'] ? $this->configJson($values, is_array($existing) ? $existing : []) : null, $id,
            ]);
            if ($update->rowCount() !== 1) {
                throw new AdminActionException('That product no longer exists.');
            }
            if ($newImagePath !== null) {
                $this->pdo->prepare('DELETE FROM product_images WHERE product_id = ?')->execute([$id]);
                $this->pdo->prepare(
                    'INSERT INTO product_images (product_id, path, sort_order, is_primary) VALUES (?, ?, 0, 1)'
                )->execute([$id, $newImagePath]);
            }
        });
    }

    /**
     * Weavers a product may be assigned to (id => name): active real
     * weavers, plus $currentId so an existing product keeps its weaver
     * (even the placeholder) until an admin reassigns it.
     *
     * @return array<int, string>
     */
    public function weaverOptions(?int $currentId): array
    {
        $statement = $this->pdo->prepare(
            'SELECT id, display_name, is_active FROM weavers
             WHERE (is_active = 1 AND slug <> ?) OR id = ? ORDER BY display_name COLLATE NOCASE, id'
        );
        $statement->execute([Catalog::PLACEHOLDER_WEAVER_SLUG, $currentId ?? 0]);
        $options = [];
        foreach ($statement->fetchAll() as $row) {
            $options[(int) $row['id']] = (string) $row['display_name']
                . ((int) $row['is_active'] === 1 ? '' : ' (inactive)');
        }

        return $options;
    }

    /**
     * Active categories (id => name), plus $currentId for an existing product.
     *
     * @return array<int, string>
     */
    public function categoryOptions(?int $currentId): array
    {
        return (new CategoryService($this->pdo))->activeOptions($currentId);
    }

    /**
     * Approves a weaver's pending listing (pending_review → active, R40).
     *
     * @throws AdminActionException When the listing is no longer pending.
     */
    public function approve(int $id): void
    {
        $this->changeListing($id, ['pending_review'], 'active');
    }

    /**
     * Deactivates a pending or active listing (R40); the weaver can no
     * longer edit it and an admin restores it with Restore.
     *
     * @throws AdminActionException
     */
    public function deactivateListing(int $id): void
    {
        $this->changeListing($id, ['pending_review', 'active'], 'deactivated');
    }

    /** @param list<string> $from */
    private function changeListing(int $id, array $from, string $to): void
    {
        $statement = $this->pdo->prepare(
            "UPDATE products SET listing_status = ?, updated_at = datetime('now')
             WHERE id = ? AND listing_status IN (" . implode(', ', array_fill(0, count($from), '?')) . ')'
        );
        $statement->execute(array_merge([$to, $id], $from));
        if ($statement->rowCount() !== 1) {
            throw new AdminActionException('That listing changed or no longer exists. Review it again.');
        }
    }

    /** Archives (false) or restores (true) a product; history is kept. */
    public function setActive(int $id, bool $active): void
    {
        $statement = $this->pdo->prepare(
            "UPDATE products SET listing_status = ?, updated_at = datetime('now') WHERE id = ?"
        );
        $statement->execute([$active ? 'active' : 'archived', $id]);
        if ($statement->rowCount() !== 1) {
            throw new AdminActionException('That product no longer exists.');
        }
    }

    /**
     * Permanently deletes a product when it has no order history. Cascaded
     * image rows and stock audit rows are removed in the same transaction;
     * unreferenced image paths are returned so the caller can discard uploads.
     *
     * @return array{slug: string, name: string, orphan_images: list<string>}
     *
     * @throws AdminActionException When missing or referenced by order items.
     */
    public function delete(int $id): array
    {
        return $this->transaction(function () use ($id): array {
            $lookup = $this->pdo->prepare('SELECT slug, name FROM products WHERE id = ?');
            $lookup->execute([$id]);
            $product = $lookup->fetch();
            if ($product === false) {
                throw new AdminActionException('That product no longer exists.');
            }

            $orders = $this->pdo->prepare('SELECT COUNT(*) FROM order_items WHERE product_id = ?');
            $orders->execute([$id]);
            if ((int) $orders->fetchColumn() > 0) {
                throw new AdminActionException('This product is part of existing order history and cannot be deleted. Archive it instead.');
            }

            $images = $this->pdo->prepare('SELECT path FROM product_images WHERE product_id = ?');
            $images->execute([$id]);
            $paths = array_values(array_unique(array_map('strval', $images->fetchAll(PDO::FETCH_COLUMN))));

            $this->pdo->prepare('DELETE FROM products WHERE id = ?')->execute([$id]);

            $orphanImages = [];
            if ($paths !== []) {
                $check = $this->pdo->prepare('SELECT COUNT(*) FROM product_images WHERE path = ?');
                foreach ($paths as $path) {
                    $check->execute([$path]);
                    if ((int) $check->fetchColumn() === 0) {
                        $orphanImages[] = $path;
                    }
                }
            }

            return [
                'slug' => (string) $product['slug'],
                'name' => (string) $product['name'],
                'orphan_images' => $orphanImages,
            ];
        });
    }

    /**
     * Seeded sample photos a new product may use instead of an upload.
     *
     * @return list<string> Public paths
     */
    public function demoImages(): array
    {
        $files = glob($this->publicDir . '/assets/img/products/*.webp') ?: [];
        sort($files);

        return array_map(static fn (string $file): string => '/assets/img/products/' . basename($file), $files);
    }

    /**
     * Exact peso string → centavos: digits with optional thousands commas and
     * up to two decimals. No floating point is involved.
     */
    public static function parsePesos(string $value): ?int
    {
        $value = trim(str_replace(['₱', ' '], '', $value));
        if (preg_match('/^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/', $value, $match) !== 1) {
            return null;
        }
        $whole = ltrim(str_replace(',', '', $match[1]), '0');
        if (strlen($whole) > 6) {
            return null;
        }
        $centavos = (int) ($whole === '' ? '0' : $whole) * 100 + (int) str_pad($match[2] ?? '', 2, '0');

        return $centavos <= self::MAX_PRICE_CENTAVOS ? $centavos : null;
    }

    public static function formatPesos(int $centavos): string
    {
        return $centavos % 100 === 0
            ? (string) intdiv($centavos, 100)
            : sprintf('%d.%02d', intdiv($centavos, 100), $centavos % 100);
    }

    private function skuTaken(string $sku, ?int $exceptId): bool
    {
        $statement = $this->pdo->prepare('SELECT COUNT(*) FROM products WHERE sku = ? AND id != ?');
        $statement->execute([$sku, $exceptId ?? 0]);

        return (int) $statement->fetchColumn() > 0;
    }

    private function uniqueSlug(string $name): string
    {
        $base = trim((string) preg_replace('/[^a-z0-9]+/', '-', strtolower(
            (string) (iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $name) ?: $name)
        )), '-');
        $base = $base === '' ? 'bag' : substr($base, 0, 60);
        $check = $this->pdo->prepare('SELECT COUNT(*) FROM products WHERE slug = ?');
        for ($suffix = 1;; $suffix++) {
            $slug = $suffix === 1 ? $base : $base . '-' . $suffix;
            $check->execute([$slug]);
            if ((int) $check->fetchColumn() === 0) {
                return $slug;
            }
        }
    }

    /** @param array<string, mixed> $values */
    private function dimensionsJson(array $values): string
    {
        return json_encode([
            'width' => (int) $values['width'],
            'height' => (int) $values['height'],
            'depth' => (int) $values['depth'],
        ], JSON_THROW_ON_ERROR);
    }

    /**
     * Form-managed fields replace their stored values; keys the form does not
     * edit (pattern, extra colors such as handle) survive from $existing.
     *
     * @param array<string, mixed> $values
     * @param array<string, mixed> $existing
     */
    private function configJson(array $values, array $existing = []): string
    {
        $colors = is_array($existing['colors'] ?? null) ? $existing['colors'] : [];

        return json_encode(array_merge($existing, [
            'shape' => $values['shape'],
            'dimensions' => [
                'width' => (int) $values['width'],
                'height' => (int) $values['height'],
                'depth' => (int) $values['depth'],
            ],
            'colors' => array_merge($colors, [
                'body' => $values['color_body'],
                'trim' => $values['color_trim'],
                'lining' => $values['color_lining'],
            ]),
            'handle_style' => $values['handle_style'],
            'material' => $values['material'],
            'lining' => $values['lining'],
            'pockets' => $values['pockets'],
        ]), JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    }

    /**
     * @template T
     * @param callable(): T $work
     * @return T
     */
    private function transaction(callable $work): mixed
    {
        $this->pdo->exec('BEGIN IMMEDIATE');
        try {
            $result = $work();
            $this->pdo->exec('COMMIT');

            return $result;
        } catch (PDOException $exception) {
            $this->rollBack();
            if (str_contains($exception->getMessage(), 'products.sku')) {
                throw new AdminActionException('Another product already uses this SKU.', 'sku');
            }

            throw $exception;
        } catch (Throwable $exception) {
            $this->rollBack();

            throw $exception;
        }
    }

    private function rollBack(): void
    {
        try {
            $this->pdo->exec('ROLLBACK');
        } catch (Throwable) {
            // Already clean or broken; the original failure matters.
        }
    }
}

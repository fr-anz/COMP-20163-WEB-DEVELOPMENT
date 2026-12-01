<?php

declare(strict_types=1);

namespace App\Support;

use PDO;

/** Fixed catalog vocabulary shared by the storefront, admin and weaver screens. */
final class Catalog
{
    /** Canonical categories in display order (N7). */
    public const CATEGORIES = ['Tote', 'Satchel', 'Sling', 'Clutch'];

    /** Controlled fiber list (SDD §15.2). */
    public const FIBERS = ['buri', 'pandan', 'tikog', 'abaca', 'other'];

    /**
     * Slug of the inactive weaver that owns products without a real weaver
     * until an administrator reassigns them. It is never public and cannot
     * sign in.
     */
    public const PLACEHOLDER_WEAVER_SLUG = 'unassigned';

    /** The placeholder weaver's id, creating it on first use. */
    public static function placeholderWeaverId(PDO $pdo): int
    {
        $pdo->prepare(
            "INSERT OR IGNORE INTO weavers (email, password_hash, slug, display_name, is_active)
             VALUES ('unassigned@weavers.invalid', '!', ?, 'Unassigned weaver', 0)"
        )->execute([self::PLACEHOLDER_WEAVER_SLUG]);
        $statement = $pdo->prepare('SELECT id FROM weavers WHERE slug = ?');
        $statement->execute([self::PLACEHOLDER_WEAVER_SLUG]);

        return (int) $statement->fetchColumn();
    }
}

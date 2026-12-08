<?php

declare(strict_types=1);

namespace Tests\Conventions;

use Tests\TestCase;

/**
 * D7 real-store copy: no customer- or staff-visible text calls the shop a
 * demo, sample, simulation or fiction. The simulation is a backend fact (N3).
 */
final class CopyRulesTest extends TestCase
{
    private const BANNED = '/\b(demo|simulat\w*|fictional|educational|illustrative|sample)\b/i';

    public function testLanguageCatalogsHaveNoDemoWording(): void
    {
        $found = [];
        foreach (glob(base_path('lang/*.json')) ?: [] as $file) {
            foreach (json_decode((string) file_get_contents($file), true, flags: JSON_THROW_ON_ERROR) as $key => $text) {
                if (is_string($text) && preg_match(self::BANNED, $text) === 1) {
                    $found[] = basename($file) . ": {$key} = {$text}";
                }
            }
        }

        self::assertSame([], $found, "UI copy must read as a real shop (D7):\n" . implode("\n", $found));
    }

    /** Staff screens never run values together with a middle dot; each value gets its own column, line or a comma. */
    public function testStaffScreensDoNotJoinValuesWithMiddleDots(): void
    {
        $found = [];
        foreach (['Pages/Admin', 'Pages/Weaver', 'components/admin', 'components/weaver', 'layouts'] as $dir) {
            foreach (glob(resource_path("js/{$dir}/*.tsx")) ?: [] as $file) {
                foreach (file($file) ?: [] as $index => $line) {
                    if (str_contains($line, '·')) {
                        $found[] = basename($file) . ':' . ($index + 1) . ': ' . trim($line);
                    }
                }
            }
        }

        self::assertSame([], $found, "Use a column, a new line or a comma instead of '·':\n" . implode("\n", $found));
    }
}

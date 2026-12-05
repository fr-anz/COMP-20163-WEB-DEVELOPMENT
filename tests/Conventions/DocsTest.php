<?php

declare(strict_types=1);

namespace Tests\Conventions;

use Tests\TestCase;

/**
 * Agent-facing text stays short and true: every file a doc names must exist,
 * the two root instruction files stay identical, and the always-read context
 * files stay inside their word budgets (.context/protocol.md).
 */
final class DocsTest extends TestCase
{
    private const EXTENSIONS = 'php|tsx?|jsx?|css|md|json|ya?ml|sh|glb|csv|xml|blade\.php';

    /** Word budgets for files every session reads. */
    private const BUDGETS = [
        '.context/project.md' => 200,
        '.context/preferences.md' => 80,
        '.context/state.md' => 120,
        '.context/rules.md' => 150,
        '.context/protocol.md' => 150,
        '.context/knowledge.md' => 800,
    ];

    public function testDocsOnlyNameFilesThatExist(): void
    {
        $files = self::repoFiles();
        $missing = [];
        foreach (self::docs() as $doc) {
            $text = (string) file_get_contents(base_path($doc));
            foreach (self::citedPaths($text, dirname($doc)) as $path) {
                $exists = file_exists(base_path($path)) || self::anyEndsWith($files, '/' . $path);
                if (!$exists) {
                    $missing[] = "{$doc}: {$path}";
                }
            }
        }

        self::assertSame([], $missing, "Docs name files that do not exist (fix or delete the prose):\n" . implode("\n", $missing));
    }

    public function testDocLinksPointAtExistingHeadings(): void
    {
        $broken = [];
        foreach (self::docs() as $doc) {
            preg_match_all('/\]\((?!https?:)([^)\s#]*)#([^)\s]+)\)/', (string) file_get_contents(base_path($doc)), $links, PREG_SET_ORDER);
            foreach ($links as [, $file, $anchor]) {
                $target = $file === '' ? $doc : self::normalize((dirname($doc) === '.' ? '' : dirname($doc) . '/') . $file);
                if (is_file(base_path($target)) && !in_array($anchor, self::anchors($target), true)) {
                    $broken[] = "{$doc}: {$file}#{$anchor}";
                }
            }
        }

        self::assertSame([], $broken, "Links to headings that do not exist:\n" . implode("\n", $broken));
    }

    public function testRootInstructionFilesMatch(): void
    {
        self::assertFileEquals(base_path('AGENTS.md'), base_path('CLAUDE.md'));
    }

    public function testContextFilesStayWithinBudget(): void
    {
        $over = [];
        foreach (self::BUDGETS as $file => $budget) {
            $words = str_word_count((string) @file_get_contents(base_path($file)), 0, '0123456789-_./`#');
            if ($words > $budget) {
                $over[] = "{$file}: {$words} words (budget {$budget})";
            }
        }

        self::assertSame([], $over, implode("\n", $over));
    }

    /** @return list<string> */
    private static function docs(): array
    {
        $docs = ['AGENTS.md', 'README.md', ...array_map(
            fn (string $path) => substr($path, strlen(base_path()) + 1),
            [...glob(base_path('docs/*.md')) ?: [], ...glob(base_path('.context/*.md')) ?: [], ...glob(base_path('design-system/*/*/*.md')) ?: []]
        )];
        // History and outside facts legitimately name files that are gone.
        $docs = array_diff($docs, ['.context/decisions.md', '.context/knowledge.md']);
        sort($docs);

        return array_values($docs);
    }

    /** @return list<string> Repo-relative paths (or bare file names) a document cites. */
    private static function citedPaths(string $text, string $dir): array
    {
        $paths = [];
        preg_match_all('/`([A-Za-z0-9_.\/-]+\.(?:' . self::EXTENSIONS . '))(?::\d+)?`/', $text, $code);
        foreach ($code[1] as $path) {
            if (!str_starts_with($path, '/')) {
                $paths[] = str_starts_with($path, './') ? substr($path, 2) : $path;
            }
        }
        preg_match_all('/\]\((?!https?:|mailto:|#)([^)\s#]+)/', $text, $links);
        foreach ($links[1] as $link) {
            $paths[] = self::normalize(($dir === '.' ? '' : $dir . '/') . $link);
        }

        return array_values(array_unique($paths));
    }

    /** @return list<string> GitHub-style heading anchors of a markdown file. */
    private static function anchors(string $file): array
    {
        preg_match_all('/^#{1,6}\s+(.+)$/m', (string) file_get_contents(base_path($file)), $headings);

        return array_map(
            fn (string $heading) => str_replace(' ', '-', (string) preg_replace('/[^\p{L}\p{N} _-]/u', '', mb_strtolower(trim($heading)))),
            $headings[1]
        );
    }

    private static function normalize(string $path): string
    {
        $parts = [];
        foreach (explode('/', $path) as $part) {
            if ($part === '..') {
                array_pop($parts);
            } elseif ($part !== '.' && $part !== '') {
                $parts[] = $part;
            }
        }

        return implode('/', $parts);
    }

    /** @return list<string> Every repo file as "/relative/path". */
    private static function repoFiles(): array
    {
        $paths = [];
        $root = base_path();
        $skip = '#^/(vendor|node_modules|\.git|storage|data)/#';
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root, \FilesystemIterator::SKIP_DOTS));
        foreach ($files as $file) {
            $path = substr($file->getPathname(), strlen($root));
            if ($file->isFile() && preg_match($skip, $path) !== 1) {
                $paths[] = $path;
            }
        }

        return $paths;
    }

    /** @param list<string> $files */
    private static function anyEndsWith(array $files, string $suffix): bool
    {
        foreach ($files as $file) {
            if (str_ends_with($file, $suffix)) {
                return true;
            }
        }

        return false;
    }
}

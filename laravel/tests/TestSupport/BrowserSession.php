<?php

declare(strict_types=1);

namespace Tests\TestSupport;

use Illuminate\Testing\TestResponse;

/**
 * Keeps cookies between requests in a feature test, like a browser, so one
 * shopper's session (cart, checkout state, completed orders) carries over.
 */
trait BrowserSession
{
    /** @var array<string, string> raw (still encrypted) cookie values */
    private array $jar = [];

    protected function visit(string $method, string $uri, array $data = [], array $headers = []): TestResponse
    {
        foreach ($this->jar as $name => $value) {
            $this->withUnencryptedCookie($name, $value);
        }
        $response = $this->call($method, $uri, $data, [], self::files($data), $this->transformHeadersToServerVars($headers));
        foreach ($response->headers->getCookies() as $cookie) {
            $this->jar[$cookie->getName()] = (string) $cookie->getValue();
        }

        return $response;
    }

    protected function forgetCookies(): void
    {
        $this->jar = [];
        $this->unencryptedCookies = [];
    }

    private static function files(array &$data): array
    {
        $files = [];
        foreach ($data as $key => $value) {
            if ($value instanceof \Illuminate\Http\UploadedFile) {
                $files[$key] = $value;
                unset($data[$key]);
            }
        }

        return $files;
    }
}

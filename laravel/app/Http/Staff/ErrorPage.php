<?php

declare(strict_types=1);

namespace App\Http\Staff;

/** The standalone Habi error page as HTML, for controllers that write their own 404. */
final class ErrorPage
{
    public static function page(int $status): string
    {
        return view('errors.page', ['code' => $status])->render();
    }
}

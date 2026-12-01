<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Staff\StaffResponder;

/** Admin screens (R17–R23): English only, signed-in administrator's email in the header. */
final class AdminResponder extends StaffResponder
{
    protected function area(): string
    {
        return 'Admin';
    }

    protected function shared(): array
    {
        return ['adminEmail' => (string) $this->session->get('admin_email', '')];
    }

    public function adminId(): int
    {
        $id = $this->session->get('admin_id');

        return is_int($id) ? $id : 0;
    }
}

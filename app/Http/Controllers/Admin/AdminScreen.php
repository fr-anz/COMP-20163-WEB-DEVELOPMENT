<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Staff\StaffController;

/** Admin screens (R17–R23): Pages/Admin/*, the signed-in administrator in the session. */
abstract class AdminScreen extends StaffController
{
    protected function area(): string
    {
        return 'Admin';
    }

    protected function adminId(): int
    {
        $id = session('admin_id');

        return is_int($id) ? $id : 0;
    }
}

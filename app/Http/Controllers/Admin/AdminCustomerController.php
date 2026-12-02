<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Services\CustomerService;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Admin customer records (R42): customers grouped by checkout email with
 * search, and one customer's contact details and orders. The detail URL
 * carries an opaque key, never the email address.
 */
final class AdminCustomerController extends AdminScreen
{
    public function __construct(
        private readonly CustomerService $customers,
    ) {
    }

    public function index(Request $request): Response
    {
        return $this->page('customers', array_merge(
            $this->customers->list($request->query()),
            ['active_nav' => 'customers']
        ));
    }

    public function show(Request $request, string $key): Response
    {
        $customer = $this->customers->find($key);
        abort_if($customer === null, 404);

        return $this->page('customer', ['active_nav' => 'customers', 'customer' => $customer]);
    }
}

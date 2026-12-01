import { StaffLogin } from '@/layouts/StaffLayout';
import type { Flash } from '@/components/admin/ui';

/** Administrator sign-in (R19): five failures pause sign-in for 60 seconds. */
export default function Login({ email, message, flash }: { email: string; message: string | null; flash: Flash }) {
    return <StaffLogin tag="Admin" action="/admin/login" email={email} message={message} flash={flash} note="After five failed attempts, sign-in pauses for 60 seconds." />;
}

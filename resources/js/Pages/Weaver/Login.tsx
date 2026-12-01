import { StaffLogin } from '@/layouts/StaffLayout';
import type { Flash } from '@/components/admin/ui';

/** Weaver sign-in (R34): same lockout as administrators. */
export default function Login({ email, message, flash }: { email: string; message: string | null; flash: Flash }) {
    return <StaffLogin tag="Weaver" action="/weaver/login" shellTitle="weaver" email={email} message={message} flash={flash} note="After five failed attempts, sign-in pauses for 60 seconds." />;
}

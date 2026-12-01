import ImagePicker from '@/components/admin/ImagePicker';
import { ErrorSummary, Field, StaffForm, type Errors } from '@/components/admin/ui';
import WeaverShell from '@/components/weaver/WeaverShell';

type Props = { weaver: { email: string; photo_path: string | null }; values: Record<string, string>; errors: Errors; limits: Record<string, number> };

/** The weaver's public profile (R35). */
export default function Profile({ weaver, values, errors, limits }: Props) {
    return (
        <WeaverShell title="Profile" activeNav="profile">
            <h1 className="mb-4 text-h2 font-semibold">Profile</h1>
            <StaffForm action="/weaver/profile" className="max-w-[640px] rounded-panel border border-line bg-surface">
                <div className="grid gap-4 px-5 py-4">
                    <ErrorSummary errors={errors} />
                    <div>
                        <p className="field-label">Sign-in email</p>
                        <p className="text-small">{weaver.email}</p>
                    </div>
                    <Field name="display_name" label="Display name" value={values.display_name} errors={errors} required maxLength={limits.display_name} />
                    <div className="grid gap-4 @2xl:grid-cols-2">
                        <Field name="community" label="Community" value={values.community} errors={errors} maxLength={limits.community} />
                        <Field name="region" label="Region" value={values.region} errors={errors} maxLength={limits.region} />
                    </div>
                    <div className="grid gap-4 @2xl:grid-cols-2">
                        <Field name="fibers" label="Fibers" value={values.fibers} errors={errors} maxLength={limits.fibers} placeholder="e.g. tikog, pandan" />
                        <Field name="techniques" label="Techniques" value={values.techniques} errors={errors} maxLength={limits.techniques} />
                    </div>
                    <Field name="story" label="Story" value={values.story} errors={errors} textarea rows={6} maxLength={limits.story} />
                    <div>
                        <p className="field-label" id="f-photo-title">
                            Photo
                        </p>
                        <ImagePicker name="photo" current={weaver.photo_path} currentAlt="Current profile photo" label="Upload photo" hint="JPG, PNG or WebP · up to 2 MB · 4:5" error={errors.photo} />
                    </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-page px-5 py-3">
                    <button type="submit" className="btn btn--primary">
                        <span>Save profile</span>
                    </button>
                </div>
            </StaffForm>
        </WeaverShell>
    );
}

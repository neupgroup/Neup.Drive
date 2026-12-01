/*
::neup.documentation::root-page-redirect
::route /
::title Root Page Redirect
::owner Neup Drive

::public

Redirects the app root to the canonical homepage route.

::returns
::datatype never

The response always redirects to `/home`.

::public end

::end
*/
import { redirect } from 'next/navigation';
import { NEUP_DRIVE_HOME_PATH } from '@/components/neup-drive/routes';

export default function RootPage() {
  redirect("/home");
}

import { redirect } from "next/navigation";

/**
 * External services no longer have a standalone list. Registration lives on
 * the Functions page's service-functions tab, so legacy links land there
 * instead of a duplicate list.
 */
export default function ServicesRedirectPage() {
  redirect("/functions#services");
}

import type { Metadata } from "next";
import { isAdminAuthenticated } from "@/lib/auth";
import { getStorageMode, readContent } from "@/lib/content-store";
import { AdminLogin, AdminStudio } from "@/components/admin-studio";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Studio",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const authenticated = await isAdminAuthenticated();

  if (!authenticated) {
    return <AdminLogin />;
  }

  const [observations, about, projects, favorites] = await Promise.all([
    readContent("observations"),
    readContent("about"),
    readContent("projects"),
    readContent("favorites"),
  ]);

  return (
    <AdminStudio
      initialObservations={observations}
      initialAbout={about}
      initialProjects={projects}
      initialFavorites={favorites}
      storageMode={getStorageMode()}
    />
  );
}

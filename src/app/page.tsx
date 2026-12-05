import { Navbar } from "@/components/navbar";
import { Hero } from "@/components/hero";
import { About } from "@/components/about";
import { Socials } from "@/components/socials";
import { Projects } from "@/components/projects";
import { GitHubGraph } from "@/components/github-graph";
import { ObservationsPreview } from "@/components/observations-preview";
import { Blogs } from "@/components/blogs";
import { Footer } from "@/components/footer";
import { ProgressiveBlur } from "@/components/ui/progressive-blur";
import { readContent } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [aboutContent, projects, allObservations] = await Promise.all([
    readContent("about"),
    readContent("projects"),
    readContent("observations"),
  ]);

  const publicObservations = allObservations.filter(
    (item) => item.visibility === "public"
  );

  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-xl px-5 pb-20 pt-8">
        <div className="space-y-10">
          {/* Hero + About + Socials form the intro block */}
          <div className="space-y-5">
            <Hero />
            <About content={aboutContent} />
            <Socials />
          </div>

          {/* Separator */}
          <hr className="border-dashed border-border/15" />

          {/* Projects */}
          <Projects items={projects} />

          {/* GitHub Contributions */}
          <GitHubGraph />

          {/* Separator */}
          <hr className="border-dashed border-border/15" />

          {/* Observations */}
          <ObservationsPreview items={publicObservations} />

          {/* Separator */}
          <hr className="border-dashed border-border/15" />

          {/* Blogs */}
          <Blogs />
        </div>
      </main>
      <div className="mx-auto w-full max-w-xl px-5 pb-16">
        <Footer />
      </div>

      {/* Progressive blur at bottom */}
      <ProgressiveBlur
        className="fixed bottom-0 left-0 right-0 z-30"
        position="bottom"
        height="80px"
      />
    </>
  );
}

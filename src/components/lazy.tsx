"use client";
import dynamic from "next/dynamic";

/**
 * Every private screen is served by one catch-all route, so anything imported
 * directly ships with all of them. Heavy screens are split here, in a Client
 * Component, because Next.js does not split dynamic imports made by the server.
 */
export const FamilyGraph = dynamic(() =>
  import("./tree").then((module) => module.FamilyGraph),
);
export const GenerationChart = dynamic(() =>
  import("./charts").then((module) => module.GenerationChart),
);
export const BackupPage = dynamic(() =>
  import("./backup").then((module) => module.BackupPage),
);
export const PersonForm = dynamic(() =>
  import("./person-form").then((module) => module.PersonForm),
);
export const LunarConverter = dynamic(() =>
  import("./lunar-converter").then((module) => module.LunarConverter),
);

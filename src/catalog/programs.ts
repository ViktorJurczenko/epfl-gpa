/**
 * The single entry point to the catalog for the rest of the app: it joins the
 * three hand-written files into one Program per Bachelor.
 */
import bachelorDatabase from './BachelorDatabase';
import blocDatabase from './BlocDatabase';
import requirementsDatabase from './RequirementsDatabase';
import bachelorStructure from './bachelorStructure';
import type { Program } from '../domain/program';

function buildProgram(name: string): Program {
  return {
    name,
    structure: bachelorStructure,
    courses: bachelorDatabase[name] ?? {},
    blocs: blocDatabase[name] ?? {},
    requirements: requirementsDatabase[name] ?? [],
  };
}

/** Every program name, in catalog order. */
export const programNames: string[] = Object.keys(bachelorDatabase);

// Built once, so a program is the same object on every render and can be a
// useMemo dependency.
const programs = new Map(programNames.map((name) => [name, buildProgram(name)]));

/**
 * The program with this exact name. An unknown name, or '' before a program is
 * chosen, gives a program with no courses, blocs or requirements.
 */
export function getProgram(name: string): Program {
  return programs.get(name) ?? buildProgram(name);
}

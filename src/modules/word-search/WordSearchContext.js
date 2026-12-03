import { createContext } from 'react';

/**
 * { rings, dispatch } from action-history, provided by BookReader for titles with
 * features.wordSearch. A context rather than props so page-reader needn't thread another
 * controller through PageReader -> PageContent. With no provider (any other title, or a
 * rules-page sample) a letter grid renders read-only.
 */
export const WordSearchContext = createContext(null);

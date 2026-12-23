import { createContext, useContext } from 'react';

/** False when the group does not check the STEM profile: nothing in the form is then marked as required. */
export const StemRequired = createContext(true);

export const ReqStar = () =>
  useContext(StemRequired) ? <span aria-hidden="true" className="text-rose-600 font-bold ml-0.5">*</span> : null;

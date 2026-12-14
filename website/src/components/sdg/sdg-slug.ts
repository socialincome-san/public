// Without the rest of sdg.utils, so the proxy can check goal paths without loading components
export const SDG_PATH_SEGMENT = 'sdg';

// sdg1 to sdg17, without a leading zero, so every goal has one URL
export const SDG_SLUG_REGEX = /^sdg([1-9]|1[0-7])$/;

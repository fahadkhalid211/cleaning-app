/**
 * Chrome can fire its install event before React loads, so this small inline script keeps it
 * for the Install button. Goes in <head>.
 */
export const CAPTURE_INSTALL = `addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__hdInstall=e;dispatchEvent(new Event('hd-install'))});addEventListener('appinstalled',function(){window.__hdInstall=null;window.__hdInstalled=true;dispatchEvent(new Event('hd-install'))});`;

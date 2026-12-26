export const API_ORIGIN = 'https://educationcrm-backend-production.up.railway.app';
export const API_PREFIX = '/api/v1';
export const ROLE = Object.freeze({ ADMIN:'ADMIN', EMPLOYEE:'EMPLOYEE', STUDENT:'STUDENT' });
export const ROLE_LABEL = Object.freeze({ ADMIN:'Administrator', EMPLOYEE:'Employee', STUDENT:'Student' });
export const INQUIRY_STATUS = Object.freeze({INTERESTED_FOLLOW_UP:'Interested - (follow up)', INTERESTED_CLOSED:'Interested - (closed)', NOT_INTERESTED_CLOSED:'Not Interested - (closed)', PURCHASED_CLOSED:'Purchased - (closed)', OTHERS_CLOSED:'Others - (closed)'});
export const INQUIRY_TYPE = Object.freeze({CALL:'Call',MAIL:'Mail',WEBSITE:'Website',SOCIAL_NETWORK:'Social Network',FRIEND_REFERENCE:'Friend Reference',ADVERTISEMENT:'Advertisement',OTHER:'Other'});
export const CALL_TYPE = Object.freeze({INBOUND:'Inbound Call',OUTBOUND:'Outbound Call'});
export const FEEDBACK_STATUS = Object.freeze({READ:'read',UNREAD:'unread'});
// Resolves relative to this module, independent of the calling page or deploy subfolder.
export const templateUrl = path => new URL('../templates/' + path, import.meta.url).href;
export const assetUrl = path => new URL('../assets/' + path, import.meta.url).href;
export const dashboardUrl = role => templateUrl(role.toLowerCase() + '-dashboard.html');
export const loginUrl = role => templateUrl('login.html?role=' + role.toLowerCase());

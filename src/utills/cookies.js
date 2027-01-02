// Cookie utility functions - Works in browser only
let access = null;
class CookieService {
  // Check if we're in browser
  _isBrowser() {
    return typeof window !== 'undefined' && typeof document !== 'undefined';
  }

  // Set cookie
  set(name, value, days = 7) {
    if (!this._isBrowser()) return;
    const expires = new Date();
    expires.setTime(expires.getTime() + (days * 24 * 60 * 60 * 1000));
    const secure = process.env.NODE_ENV === 'production' ? ';secure' : '';
    document.cookie = `${name}=${value};expires=${expires.toUTCString()};path=/;SameSite=Lax${secure}`;
  }

  // Get cookie
  get(name) {
    if (!this._isBrowser()) return null;
    const nameEQ = name + "=";
    const ca = document.cookie.split(';');
    for(let i = 0; i < ca.length; i++) {
      let c = ca[i];
      while (c.charAt(0) === ' ') c = c.substring(1, c.length);
      if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
    }
    return null;
  }

  // Delete cookie
  delete(name) {
    if (!this._isBrowser()) return;
    document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
  }

  // Set auth data
  setAuthData(token) {
    if (!this._isBrowser() || !token) return;
    if (this.get('token') === token) return; // Preserve existing sessions during migration.
    access = token;
    this.delete('token');
    this.set('sessionActive', '1', 30);
  }

  // Set user json
  setUser(user, days = 7) {
    try {
      const value = encodeURIComponent(JSON.stringify({ id: user?.id, _id: user?._id, name: user?.name, role: user?.role }));
      this.set('user', value, days);
    } catch {
      // ignore
    }
  }

  // Clear auth data
  clearAuthData() {
    access = null;
    this.delete('sessionActive');
    this.delete('token');
    this.delete('user');
    this.delete('guestId');
    
  }

  // Check if authenticated
  isAuthenticated() {
    return !!this.getCurrentToken() || !!this.get('sessionActive');
  }

  // Get current user
  getCurrentUser() {
    const user = this.get('user');
    try { return user ? JSON.parse(user.startsWith('{') ? user : decodeURIComponent(user)) : null; }
    catch { return null; }
  }

  // Get current token
  getCurrentToken() {
    return access || this.get('token');
  }
}

export const cookieService = new CookieService();

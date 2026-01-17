import { logger, logError, logWarn, logDebug, logSuccess, logAuth } from '../../shared/utils/logger.js';

interface AuthToken {
  token: string;
  expiresAt: number;
  provider: AuthProvider;
}

export enum AuthProvider {
  GOOGLE = 'google',
  M365 = 'm365'
}

export interface UserInfo {
  name: string;
  email: string;
  picture?: string;
  provider: AuthProvider;
}

interface BaseAuthResult {
  accessToken: string;
  idToken?: string;
  name: string;
  email: string;
  picture?: string;
}

interface GoogleAuthResult extends BaseAuthResult {
  idToken: string;
}

interface M365AuthResult extends BaseAuthResult {
  idToken?: string;
}

interface AuthProviderConfig {
  clientIdKey: string;
  authEndpoint: string;
  userInfoEndpoint: string;
  scopes: string[];
  backendExchangeEndpoint: string;
}


class AuthService {
  private static instance: AuthService;
  private readonly API_BASE_URL = process.env.Backend_URL || 'https://localhost:3000';
  private tokenRefreshTimeoutId: number | null = null;
  private storageMutex: Promise<void> = Promise.resolve();
  private currentProvider: AuthProvider | null = null;

  private readonly providerConfigs: Record<AuthProvider, AuthProviderConfig> = {
    [AuthProvider.GOOGLE]: {
      clientIdKey: 'Client_Id_google',
      authEndpoint: 'https://accounts.google.com/o/oauth2/auth',
      userInfoEndpoint: 'https://www.googleapis.com/oauth2/v2/userinfo',
      scopes: ['openid', 'profile', 'email'],
      backendExchangeEndpoint: '/auth/google/token'
    },
    [AuthProvider.M365]: {
      clientIdKey: 'Client_Id_m365',
      authEndpoint: 'https://login.microsoftonline.com/{tenant}/oauth2/v2.0/authorize',
      userInfoEndpoint: 'https://graph.microsoft.com/v1.0/me',
      scopes: ['openid', 'profile', 'email', 'User.Read'],
      backendExchangeEndpoint: '/auth/m365/token'
    }
  };
  
  private constructor() {
    // Private constructor to enforce singleton pattern
  }


  // Get the singleton instance of AuthService
  public static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  /**
   * Unified authentication method for all providers
   */
  public async authenticate(provider: AuthProvider = AuthProvider.GOOGLE): Promise<UserInfo> {
    try {
      this.currentProvider = provider;
      
      if (provider === AuthProvider.GOOGLE) {
        return this.authenticateWithGoogle();
      } else if (provider === AuthProvider.M365) {
        return this.authenticateWithM365();
      } else {
        throw new Error(`Unsupported authentication provider: ${provider}`);
      }
    } catch (error) {
      logError(`${provider} Authentication failed:`, error);
      throw new Error(`${provider} Authentication failed. Please try again.`);
    }
  }

  /**
   * Initiates Google OAuth authentication flow
   */
  public async authenticateWithGoogle(): Promise<UserInfo> {
    try {
      // First perform Google authentication
      const googleAuth = await this.performGoogleAuth();
      
      // Exchange Google ID token for our custom JWT
      await this.exchangeGoogleTokenForJwt(googleAuth.idToken);
      
      // Record login history after successful authentication
      await this.recordLoginHistory();

      // Return user information
      return {
        name: googleAuth.name,
        email: googleAuth.email,
        picture: googleAuth.picture,
        provider: AuthProvider.GOOGLE
      };
    } catch (error) {
       logError('Authentication failed:', error);
      throw new Error('Authentication failed. Please try again.');
    }
  }

  /**
   * Initiates Microsoft 365 OAuth authentication flow
   */
  public async authenticateWithM365(): Promise<UserInfo> {
    try {
      logAuth('Starting M365 authentication flow...');
      
      // First perform M365 authentication
      logAuth('Step 1: Performing M365 OAuth flow...');
      const m365Auth = await this.performM365Auth();
      logAuth('Step 1: M365 OAuth completed successfully');
      
      // Exchange M365 access token for our custom JWT
      logAuth('Step 2: Exchanging M365 token for JWT...');
      await this.exchangeM365TokenForJwt(m365Auth.accessToken);
      logAuth('Step 2: Token exchange completed successfully');
      
      // Record login history after successful authentication
      logAuth('Step 3: Recording login history...');
      await this.recordLoginHistory();
      logAuth('Step 3: Login history recorded');

      logSuccess('M365 authentication flow completed successfully');
      
      // Return user information
      return {
        name: m365Auth.name,
        email: m365Auth.email,
        picture: m365Auth.picture,
        provider: AuthProvider.M365
      };
    } catch (error) {
      logError('M365 Authentication failed at step:', error);
      
      // Log more specific error details
      if (error instanceof Error) {
        logError('Error message:', error.message);
        logError('Error stack:', error.stack);
      }
      
      // Provide more specific error messages based on error type
      let errorMessage = 'M365 Authentication failed. Please try again.';
      if (error instanceof Error) {
        if (error.message.includes('Client ID not configured')) {
          errorMessage = 'M365 Client ID not configured. Please check your environment variables.';
        } else if (error.message.includes('OAuth failed')) {
          errorMessage = 'M365 OAuth flow failed. Please check your Azure AD configuration.';
        } else if (error.message.includes('Failed to exchange')) {
          errorMessage = 'Token exchange failed. Please check your backend server.';
        } else if (error.message.includes('No access token')) {
          errorMessage = 'No access token received from Microsoft. Please try again.';
        }
      }
      
      throw new Error(errorMessage);
    }
  }

  /**
   * Performs the Google OAuth authentication flow
   */
  private async performGoogleAuth(): Promise<GoogleAuthResult> {
    return new Promise((resolve, reject) => {
      const clientId = process.env.Client_Id_google;
      if (!clientId) {
        reject(new Error('Google Client ID not configured'));
        return;
      }

      const redirectUrl = chrome.identity.getRedirectURL();
      
      // Request both access_token and id_token
      const authUrl = `https://accounts.google.com/o/oauth2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUrl)}&response_type=token id_token&scope=openid profile email&prompt=select_account`;
      
      chrome.identity.launchWebAuthFlow(
        { url: authUrl, interactive: true },
        async (responseUrl) => {
          if (chrome.runtime.lastError || !responseUrl) {
            reject(new Error("Google OAuth failed: " + (chrome.runtime.lastError?.message || "Unknown error")));
            return;
          }
          
          try {
            const urlParams = new URLSearchParams(new URL(responseUrl).hash.substring(1));
            const accessToken = urlParams.get("access_token");
            const idToken = urlParams.get("id_token");
            
            if (!accessToken || !idToken) {
              reject(new Error("Tokens not found in OAuth response"));
              return;
            }
            
            // Get user info from Google API
            const userInfoResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
              headers: { Authorization: `Bearer ${accessToken}` }
            });
            
            if (!userInfoResponse.ok) {
              throw new Error(`Failed to fetch user info: ${userInfoResponse.status}`);
            }
            
            const userInfo = await userInfoResponse.json();
            
            // Store Google tokens for possible reuse
            await Promise.all([
              this.setStorageItem('googleAccessToken', accessToken),
              this.setStorageItem('googleIdToken', idToken),
              this.setStorageItem('googleUserInfo', JSON.stringify({
                name: userInfo.name,
                email: userInfo.email,
                picture: userInfo.picture
              }))
            ]);
            logger.debug('idToken:', idToken);
            resolve({ 
              accessToken, 
              idToken, 
              name: userInfo.name, 
              email: userInfo.email,
              picture: userInfo.picture 
            });
          } catch (error) {
            reject(new Error("Error fetching Google user info: " + String(error)));
          }
        }
      );
    });
  }

  /**
   * Exchange Google ID token for our custom JWT token
   */
  private async exchangeGoogleTokenForJwt(googleIdToken: string, skipScheduleRefresh: boolean = false): Promise<string> {
    try {
      logAuth('Exchanging Google ID token for JWT...');
      logDebug('Google ID token length:', googleIdToken?.length || 0);
      logDebug('API endpoint:', `${this.API_BASE_URL}/auth/google/token`);
      
      const response = await fetch(`${this.API_BASE_URL}/auth/google/token`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${googleIdToken}`,
          'Content-Type': 'application/json',
          'X-App-Source': 'extension'
        }
      });
      
      logDebug('Exchange response status:', response.status, response.statusText);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        logError('Token exchange failed:', errorData);
        throw new Error(errorData.error || `HTTP ${response.status}: Failed to exchange token`);
      }

      const data = await response.json();
      logSuccess('Token exchange successful, received data keys:', Object.keys(data));
      
      const jwt = data.token;
      
      if (!jwt) {
        logError('No JWT token in response data:', data);
        throw new Error('No JWT token received from server');
      }
      
      logAuth('JWT token received, length:', jwt.length);
      
      // Validate JWT format before processing
      if (!this.isValidJwtFormat(jwt)) {
        logError('Invalid JWT format received');
        throw new Error('Invalid JWT format received from server');
      }
      
      logger.success('JWT format validation passed');
      
      // Parse JWT to get expiration time
      const payload = this.parseJwt(jwt);
      const expiresAt = payload.exp * 1000; // Convert to milliseconds
      
      logger.info('JWT expires at:', new Date(expiresAt).toLocaleString());
      logger.info('JWT valid for:', Math.round((expiresAt - Date.now()) / (60 * 1000)), 'minutes');
      
      // Store the JWT token
      await this.storeAuthToken(jwt, expiresAt, AuthProvider.GOOGLE);
      logger.success('JWT token stored successfully');
      
      // Set up automatic token refresh only if not called from refresh timeout
      if (!skipScheduleRefresh) {
        this.scheduleTokenRefresh(expiresAt);
        logger.info('Token refresh scheduled');
      } else {
        logger.info('Skipping token refresh scheduling (called from refresh timeout)');
      }
      
      return jwt;
    } catch (error) {
      logger.error('Error exchanging Google token for JWT:', error);
      throw error;
    }
  }

  /**
   * Performs the Microsoft 365 OAuth authentication flow
   */
  private async performM365Auth(): Promise<M365AuthResult> {
    return new Promise((resolve, reject) => {
      logAuth('Checking M365 configuration...');
      
      const clientId = process.env.Client_Id_m365;
      logDebug('M365 Client ID available:', !!clientId);
      logDebug('M365 Client ID (first 8 chars):', clientId ? clientId.substring(0, 8) + '...' : 'NOT SET');
      
      if (!clientId) {
        logError('Microsoft 365 Client ID not configured in environment');
        reject(new Error('Microsoft 365 Client ID not configured'));
        return;
      }

      const redirectUrl = chrome.identity.getRedirectURL();
      const tenantId = process.env.M365_Tenant_Id || 'common';
      
      logAuth('M365 OAuth configuration:');
      logDebug('  Client ID:', clientId.substring(0, 8) + '...');
      logDebug('  Tenant ID:', tenantId);
      logDebug('  Redirect URL:', redirectUrl);
      
      // Microsoft identity platform endpoint with implicit flow
      const authUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize?client_id=${clientId}&response_type=token&redirect_uri=${encodeURIComponent(redirectUrl)}&scope=openid profile email User.Read&response_mode=fragment&state=12345&nonce=678910`;
      
      logAuth('Launching M365 OAuth flow...');
      logDebug('Auth URL:', authUrl);
      
      chrome.identity.launchWebAuthFlow(
        { url: authUrl, interactive: true },
        async (responseUrl) => {
          if (chrome.runtime.lastError) {
            logError('Chrome identity API error:', chrome.runtime.lastError);
            reject(new Error("Microsoft 365 OAuth failed: " + chrome.runtime.lastError.message));
            return;
          }
          
          if (!responseUrl) {
            logError('No response URL received from OAuth flow');
            reject(new Error("Microsoft 365 OAuth failed: No response URL"));
            return;
          }
          
          try {
            logAuth('M365 OAuth response received');
            logDebug('Response URL (first 100 chars):', responseUrl.substring(0, 100) + '...');
            
            // Check if it's an error response first
            if (responseUrl.includes('error=')) {
              logError('OAuth error detected in response URL');
              
              const url = new URL(responseUrl);
              const errorParams = new URLSearchParams(url.search);
              const hashParams = new URLSearchParams(url.hash.substring(1));
              
              const error = errorParams.get('error') || hashParams.get('error');
              const errorDescription = errorParams.get('error_description') || hashParams.get('error_description');
              const errorCode = errorParams.get('error_code') || hashParams.get('error_code');
              
              logError('OAuth error details:', { error, errorDescription, errorCode });
              reject(new Error(`M365 OAuth error: ${error} - ${errorDescription}`));
              return;
            }
            
            // Parse the response URL
            const url = new URL(responseUrl);
            const urlParams = new URLSearchParams(url.hash.substring(1));
            const accessToken = urlParams.get("access_token");
            
            logDebug('OAuth response parameters:', Object.fromEntries(urlParams.entries()));
            
            if (!accessToken) {
              logError('No access token found in M365 response');
              logError('Available parameters:', Array.from(urlParams.keys()));
              logError('Full response URL:', responseUrl);
              reject(new Error("Access token not found in M365 OAuth response. Check Azure AD app registration."));
              return;
            }
            
            logAuth('Access token received, fetching user info from Graph API...');
            logDebug('Access token length:', accessToken.length);
            
            // Get user info from Microsoft Graph API
            const userInfoResponse = await fetch("https://graph.microsoft.com/v1.0/me", {
              headers: { Authorization: `Bearer ${accessToken}` }
            });
            
            logDebug('Graph API response status:', userInfoResponse.status, userInfoResponse.statusText);
            
            if (!userInfoResponse.ok) {
              const errorText = await userInfoResponse.text();
              logError('Graph API error:', userInfoResponse.status, errorText);
              throw new Error(`Failed to fetch M365 user info: ${userInfoResponse.status} - ${errorText}`);
            }
            
            const userInfo = await userInfoResponse.json();
            logAuth('User info received from Graph API');
            logDebug('User info:', {
              displayName: userInfo.displayName,
              mail: userInfo.mail,
              userPrincipalName: userInfo.userPrincipalName,
              id: userInfo.id
            });
            
            // Store M365 tokens for possible reuse
            logAuth('Storing M365 tokens and user info...');
            await Promise.all([
              this.setStorageItem('m365AccessToken', accessToken),
              this.setStorageItem('m365UserInfo', JSON.stringify({
                name: userInfo.displayName || userInfo.name || 'Unknown',
                email: userInfo.mail || userInfo.userPrincipalName,
                picture: userInfo.photo ? `https://graph.microsoft.com/v1.0/me/photo/$value` : undefined,
                provider: AuthProvider.M365
              }))
            ]);
            
            logSuccess('M365 authentication successful, user info stored');
            
            resolve({ 
              accessToken, 
              name: userInfo.displayName || userInfo.name || 'Unknown', 
              email: userInfo.mail || userInfo.userPrincipalName,
              picture: userInfo.photo ? `https://graph.microsoft.com/v1.0/me/photo/$value` : undefined
            });
          } catch (parseError) {
            logError('Error processing M365 OAuth response:', parseError);
            reject(new Error("Error fetching M365 user info: " + String(parseError)));
          }
        }
      );
    });
  }

  /**
   * Exchange Microsoft 365 access token for our custom JWT token
   */
  private async exchangeM365TokenForJwt(m365AccessToken: string, skipScheduleRefresh: boolean = false): Promise<string> {
    try {
      logAuth('Exchanging M365 access token for JWT...');
      logDebug('M365 access token length:', m365AccessToken?.length || 0);
      logDebug('API endpoint:', `${this.API_BASE_URL}/auth/m365/token`);
      
      const response = await fetch(`${this.API_BASE_URL}/auth/m365/token`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${m365AccessToken}`,
          'Content-Type': 'application/json',
          'X-App-Source': 'extension'
        }
      });
      
      logDebug('M365 exchange response status:', response.status, response.statusText);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        logError('M365 token exchange failed:', errorData);
        throw new Error(errorData.error || `HTTP ${response.status}: Failed to exchange M365 token`);
      }

      const data = await response.json();
      logSuccess('M365 token exchange successful, received data keys:', Object.keys(data));
      
      const jwt = data.token;
      
      if (!jwt) {
        logError('No JWT token in M365 response data:', data);
        throw new Error('No JWT token received from server');
      }
      
      logAuth('JWT token received from M365 exchange, length:', jwt.length);
      
      // Validate JWT format before processing
      if (!this.isValidJwtFormat(jwt)) {
        logError('Invalid JWT format received from M365 exchange');
        throw new Error('Invalid JWT format received from server');
      }
      
      logger.success('M365 JWT format validation passed');
      
      // Parse JWT to get expiration time
      const payload = this.parseJwt(jwt);
      const expiresAt = payload.exp * 1000; // Convert to milliseconds
      
      logger.info('M365 JWT expires at:', new Date(expiresAt).toLocaleString());
      logger.info('M365 JWT valid for:', Math.round((expiresAt - Date.now()) / (60 * 1000)), 'minutes');
      
      // Store the JWT token
      await this.storeAuthToken(jwt, expiresAt, AuthProvider.M365);
      logger.success('M365 JWT token stored successfully');
      
      // Set up automatic token refresh only if not called from refresh timeout
      if (!skipScheduleRefresh) {
        this.scheduleTokenRefresh(expiresAt);
        logger.info('M365 token refresh scheduled');
      } else {
        logger.info('Skipping M365 token refresh scheduling (called from refresh timeout)');
      }
      
      return jwt;
    } catch (error) {
      logger.error('Error exchanging M365 token for JWT:', error);
      throw error;
    }
  }

  /**
   * Validate JWT format
   */
  private isValidJwtFormat(token: string): boolean {
    if (!token || typeof token !== 'string') {
      return false;
    }
    
    const parts = token.split('.');
    if (parts.length !== 3) {
      return false;
    }
    
    // Check if it's not a hash (common corruption case)
    if (/^[a-f0-9]{40,64}$/i.test(token)) {
      return false;
    }
    
    // Basic JWT structure validation
    try {
      const header = parts[0].replace(/-/g, '+').replace(/_/g, '/');
      const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      
      atob(header);
      atob(payload);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Parse JWT token to get its payload
   */
  private parseJwt(token: string): any {
    try {
      const base64Url = token.split('.')[1];
      if (!base64Url) {
        throw new Error('Invalid JWT token format');
      }
      
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );

      return JSON.parse(jsonPayload);
    } catch (error) {
      logger.error('Error parsing JWT:', error);
      return { exp: Math.floor(Date.now() / 1000) + 3600 }; // Default to 1 hour from now
    }
  }

  /**
   * Store the JWT token with enhanced validation and retry logic
   */
  private async storeAuthToken(token: string, expiresAt: number, provider: AuthProvider = AuthProvider.GOOGLE): Promise<void> {
    try {
      // Validate JWT format before storing
      if (!this.isValidJwtFormat(token)) {
        throw new Error('Invalid JWT token format - cannot store');
      }
      
      const authToken: AuthToken = {
        token,
        expiresAt,
        provider
      };
      
      const tokenString = JSON.stringify(authToken);
      
      // Store with retry logic and verification
      let retries = 3;
      while (retries > 0) {
        try {
          await this.setStorageItem('authToken', tokenString);
          
          // Immediately verify the storage was successful
          const storedValue = await this.getStorageItem('authToken');
          if (storedValue !== tokenString) {
            throw new Error('Storage verification failed - stored value differs from expected');
          }
          
          break;
        } catch (error) {
          retries--;
          logger.error(`Storage attempt failed, retries left: ${retries}`, error);
          if (retries === 0) throw error;
          
          // Wait before retry
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }
    } catch (error) {
      logger.error('Error storing auth token:', error);
      throw error;
    }
  }

  /**
   * Schedule a token refresh before the current token expires
   */
  private scheduleTokenRefresh(expiresAt: number): void {
    // Clear any existing timeout
    if (this.tokenRefreshTimeoutId !== null) {
      clearTimeout(this.tokenRefreshTimeoutId);
    }
    
    const currentTime = Date.now();
    const timeUntilExpiry = expiresAt - currentTime;
    
    // Don't schedule if token is already expired or expires very soon
    if (timeUntilExpiry <= 0) {
      logger.warn('Cannot schedule refresh for expired token');
      return;
    }
    
    // Refresh 1 minute before expiry to avoid service interruption
    const refreshTime = Math.max(timeUntilExpiry - 60000, 30000); // Refresh 1 min before expiry, minimum 30 seconds
    
    this.tokenRefreshTimeoutId = setTimeout(async () => {
      try {
        // Determine the current provider and refresh accordingly
        const currentProvider = await this.getCurrentProvider();
        
        if (currentProvider === AuthProvider.GOOGLE) {
          const freshGoogleAuth = await this.refreshGoogleTokenSilently();
          if (freshGoogleAuth && freshGoogleAuth.idToken) {
            await this.exchangeGoogleTokenForJwt(freshGoogleAuth.idToken, true); // Skip scheduling another refresh
            logger.info('Google JWT refreshed successfully after expiration');
          } else {
            logger.warn('Failed to get fresh Google ID token for refresh');
          }
        } else if (currentProvider === AuthProvider.M365) {
          const freshM365Auth = await this.refreshM365TokenSilently();
          if (freshM365Auth && freshM365Auth.accessToken) {
            await this.exchangeM365TokenForJwt(freshM365Auth.accessToken, true); // Skip scheduling another refresh
            logger.info('M365 JWT refreshed successfully after expiration');
          } else {
            logger.warn('Failed to get fresh M365 access token for refresh');
          }
        } else {
          logger.warn('Unknown provider for token refresh, defaulting to Google');
          const freshGoogleAuth = await this.refreshGoogleTokenSilently();
          if (freshGoogleAuth && freshGoogleAuth.idToken) {
            await this.exchangeGoogleTokenForJwt(freshGoogleAuth.idToken, true);
          }
        }
      } catch (error) {
        logger.error('Failed to refresh token:', error);
      }
    }, refreshTime) as unknown as number;
  }

  /**
   * Get stored Google ID token
   */
  private async getGoogleIdToken(): Promise<string | null> {
    try {
      return await this.getStorageItem('googleIdToken');
    } catch (error) {
      logger.error('Error getting Google ID token:', error);
      return null;
    }
  }

  /**
   * Silently refresh Google tokens to get a new ID token
   */
  private async refreshGoogleTokenSilently(): Promise<GoogleAuthResult | null> {
    try {
      logger.info('Attempting silent Google token refresh...');
      
      const clientId = process.env.Client_Id_google;
      if (!clientId) {
        logger.error('Google Client ID not configured for silent refresh');
        throw new Error('Google Client ID not configured');
      }

      const redirectUrl = chrome.identity.getRedirectURL();
      
      // Use silent authentication with prompt=none to avoid user interaction
      const authUrl = `https://accounts.google.com/o/oauth2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUrl)}&response_type=token id_token&scope=openid profile email&prompt=none`;
      
      logger.debug('Silent refresh URL prepared, attempting token refresh...');
      
      return new Promise((resolve) => {
        chrome.identity.launchWebAuthFlow(
          { url: authUrl, interactive: false }, // Silent refresh
          async (responseUrl) => {
            if (chrome.runtime.lastError || !responseUrl) {
              logger.warn('Silent refresh failed:', chrome.runtime.lastError?.message || 'No response URL');
              resolve(null);
              return;
            }
            
            try {
              const urlParams = new URLSearchParams(new URL(responseUrl).hash.substring(1));
              const accessToken = urlParams.get("access_token");
              const idToken = urlParams.get("id_token");
              
              if (!accessToken || !idToken) {
                logger.warn('Silent refresh succeeded but tokens missing');
                resolve(null);
                return;
              }
              
              logger.success('Silent refresh got tokens, fetching user info...');
              
              // Get user info from Google API
              const userInfoResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
                headers: { Authorization: `Bearer ${accessToken}` }
              });
              
              if (!userInfoResponse.ok) {
                logger.warn('Failed to fetch user info during silent refresh');
                resolve(null);
                return;
              }
              
              const userInfo = await userInfoResponse.json();
              
              logger.info('Updating stored tokens from silent refresh...');
              
              // Update stored Google tokens
              await Promise.all([
                this.setStorageItem('googleAccessToken', accessToken),
                this.setStorageItem('googleIdToken', idToken),
                this.setStorageItem('googleUserInfo', JSON.stringify({
                  name: userInfo.name,
                  email: userInfo.email,
                  picture: userInfo.picture
                }))
              ]);
              
              logger.success('Silent refresh completed successfully');
              
              resolve({ 
                accessToken, 
                idToken, 
                name: userInfo.name, 
                email: userInfo.email,
                picture: userInfo.picture 
              });
            } catch (error) {
              logger.error('Error processing silent refresh response:', error);
              resolve(null);
            }
          }
        );
      });
    } catch (error) {
      logger.error('Error during silent Google token refresh:', error);
      return null;
    }
  }

  /**
   * Silently refresh M365 tokens to get a new access token
   */
  private async refreshM365TokenSilently(): Promise<M365AuthResult | null> {
    try {
      logger.info('Attempting silent M365 token refresh...');
      
      const clientId = process.env.Client_Id_m365;
      if (!clientId) {
        logger.error('M365 Client ID not configured for silent refresh');
        throw new Error('M365 Client ID not configured');
      }

      const redirectUrl = chrome.identity.getRedirectURL();
      const tenantId = process.env.M365_Tenant_Id || 'common';
      
      // Use silent authentication with prompt=none to avoid user interaction
      const authUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize?client_id=${clientId}&response_type=token&redirect_uri=${encodeURIComponent(redirectUrl)}&scope=openid profile email User.Read&prompt=none&response_mode=fragment`;
      
      logger.debug('Silent M365 refresh URL prepared, attempting token refresh...');
      
      return new Promise((resolve) => {
        chrome.identity.launchWebAuthFlow(
          { url: authUrl, interactive: false }, // Silent refresh
          async (responseUrl) => {
            if (chrome.runtime.lastError || !responseUrl) {
              logger.warn('Silent M365 refresh failed:', chrome.runtime.lastError?.message || 'No response URL');
              resolve(null);
              return;
            }
            
            try {
              const urlParams = new URLSearchParams(new URL(responseUrl).hash.substring(1));
              const accessToken = urlParams.get("access_token");
              
              if (!accessToken) {
                logger.warn('Silent M365 refresh succeeded but access token missing');
                resolve(null);
                return;
              }
              
              logger.success('Silent M365 refresh got token, fetching user info...');
              
              // Get user info from Microsoft Graph API
              const userInfoResponse = await fetch("https://graph.microsoft.com/v1.0/me", {
                headers: { Authorization: `Bearer ${accessToken}` }
              });
              
              if (!userInfoResponse.ok) {
                logger.warn('Failed to fetch M365 user info during silent refresh');
                resolve(null);
                return;
              }
              
              const userInfo = await userInfoResponse.json();
              
              logger.info('Updating stored M365 tokens from silent refresh...');
              
              // Update stored M365 tokens
              await Promise.all([
                this.setStorageItem('m365AccessToken', accessToken),
                this.setStorageItem('m365UserInfo', JSON.stringify({
                  name: userInfo.displayName || userInfo.name || 'Unknown',
                  email: userInfo.mail || userInfo.userPrincipalName,
                  picture: userInfo.photo ? `https://graph.microsoft.com/v1.0/me/photo/$value` : undefined,
                  provider: AuthProvider.M365
                }))
              ]);
              
              logger.success('Silent M365 refresh completed successfully');
              
              resolve({ 
                accessToken, 
                name: userInfo.displayName || userInfo.name || 'Unknown', 
                email: userInfo.mail || userInfo.userPrincipalName,
                picture: userInfo.photo ? `https://graph.microsoft.com/v1.0/me/photo/$value` : undefined
              });
            } catch (error) {
              logger.error('Error processing silent M365 refresh response:', error);
              resolve(null);
            }
          }
        );
      });
    } catch (error) {
      logger.error('Error during silent M365 token refresh:', error);
      return null;
    }
  }

  /**
   * Get the current authentication provider from stored tokens
   */
  private async getCurrentProvider(): Promise<AuthProvider | null> {
    try {
      const authTokenJson = await this.getStorageItem('authToken');
      if (!authTokenJson) return null;
      
      const authToken: AuthToken = JSON.parse(authTokenJson);
      return authToken.provider || AuthProvider.GOOGLE; // Default to Google for backward compatibility
    } catch (error) {
      return null;
    }
  }

  /**
   * Check if token needs refresh on extension startup/reopening
   */
  public async checkAndRefreshOnStartup(): Promise<boolean> {
    try {
      logger.info('Checking token status on extension startup...');
      
      const authTokenJson = await this.getStorageItem('authToken');
      if (!authTokenJson) {
        logger.info('No token found on startup');
        return false;
      }
      
      let authToken: AuthToken;
      try {
        authToken = JSON.parse(authTokenJson);
      } catch (error) {
        logger.error('Invalid token format on startup, clearing...');
        await this.removeStorageItem('authToken');
        return false;
      }
      
      const currentTime = Date.now();
      const timeUntilExpiry = authToken.expiresAt - currentTime;
      
      // If token expired while extension was closed, refresh immediately
      if (authToken.expiresAt <= currentTime) {
        logger.info('Token expired while extension was closed, refreshing...');
        return await this.refreshJwtInBackground();
      }
      
      // If token expires within 2 minutes, refresh proactively  
      if (timeUntilExpiry <= 120000) {
        logger.info('Token expires soon, refreshing proactively...');
        return await this.refreshJwtInBackground();
      }
      
      // Token is still valid, reschedule refresh
      logger.info(`Token valid for ${Math.round(timeUntilExpiry / 60000)} more minutes, rescheduling refresh...`);
      this.scheduleTokenRefresh(authToken.expiresAt);
      return true;
      
    } catch (error) {
      logger.error('Error checking token on startup:', error);
      return false;
    }
  }

  /**
   * Public method for background JWT refresh - supports both providers
   */
  public async refreshJwtInBackground(): Promise<boolean> {
    try {
      logger.info('Starting background JWT refresh...');
      
      // Determine current provider
      const currentProvider = await this.getCurrentProvider();
      if (!currentProvider) {
        logger.warn('No current provider found, defaulting to Google');
        return this.refreshGoogleJwtInBackground();
      }
      
      logger.info(`Refreshing JWT for provider: ${currentProvider}`);
      
      if (currentProvider === AuthProvider.GOOGLE) {
        return this.refreshGoogleJwtInBackground();
      } else if (currentProvider === AuthProvider.M365) {
        return this.refreshM365JwtInBackground();
      }
      
      logger.warn('Unsupported provider for background refresh:', currentProvider);
      return false;
      
    } catch (error) {
      logger.error('Background JWT refresh error:', error);
      return false;
    }
  }

  /**
   * Background JWT refresh for Google provider
   */
  private async refreshGoogleJwtInBackground(): Promise<boolean> {
    try {
      // First try to use existing Google ID token
      const existingIdToken = await this.getGoogleIdToken();
      if (existingIdToken) {
        logger.debug('Using existing Google ID token for JWT refresh');
        try {
          await this.exchangeGoogleTokenForJwt(existingIdToken, true);
          logger.success('Background Google JWT refresh successful with existing token');
          return true;
        } catch (error) {
          logger.warn('Existing Google ID token failed, trying silent refresh...');
        }
      }
      
      // Try silent refresh to get new tokens
      const freshAuth = await this.refreshGoogleTokenSilently();
      if (freshAuth && freshAuth.idToken) {
        logger.debug('Got fresh Google tokens, exchanging for JWT...');
        await this.exchangeGoogleTokenForJwt(freshAuth.idToken, true);
        logger.success('Background Google JWT refresh successful with fresh tokens');
        return true;
      }
      
      logger.warn('Background Google JWT refresh failed - both existing and fresh tokens unavailable');
      return false;
    } catch (error) {
      logger.error('Background Google JWT refresh error:', error);
      return false;
    }
  }

  /**
   * Background JWT refresh for M365 provider
   */
  private async refreshM365JwtInBackground(): Promise<boolean> {
    try {
      // First try to use existing M365 access token
      const existingAccessToken = await this.getM365AccessToken();
      if (existingAccessToken) {
        logger.debug('Using existing M365 access token for JWT refresh');
        try {
          await this.exchangeM365TokenForJwt(existingAccessToken, true);
          logger.success('Background M365 JWT refresh successful with existing token');
          return true;
        } catch (error) {
          logger.warn('Existing M365 access token failed, trying silent refresh...');
        }
      }
      
      // Try silent refresh to get new tokens
      const freshAuth = await this.refreshM365TokenSilently();
      if (freshAuth && freshAuth.accessToken) {
        logger.debug('Got fresh M365 tokens, exchanging for JWT...');
        await this.exchangeM365TokenForJwt(freshAuth.accessToken, true);
        logger.success('Background M365 JWT refresh successful with fresh tokens');
        return true;
      }
      
      logger.warn('Background M365 JWT refresh failed - both existing and fresh tokens unavailable');
      return false;
    } catch (error) {
      logger.error('Background M365 JWT refresh error:', error);
      return false;
    }
  }
  
  /**
   * Get stored Google Access token
   */
  public async getGoogleAccessToken(): Promise<string | null> {
    try {
      return await this.getStorageItem('googleAccessToken');
    } catch (error) {
      logger.error('Error getting Google Access token:', error);
      return null;
    }
  }

  /**
   * Get stored M365 Access token
   */
  public async getM365AccessToken(): Promise<string | null> {
    try {
      return await this.getStorageItem('m365AccessToken');
    } catch (error) {
      return null;
    }
  }


  /**
   * Check if user is authenticated with a valid token
   */
  public async isAuthenticated(): Promise<boolean> {
    try {
      const authTokenJson = await this.getStorageItem('authToken');
      if (!authTokenJson) {
        return false;
      }
      
      // Check if the token looks like a hash instead of JSON (corruption detection)
      if (authTokenJson.length === 64 && /^[a-f0-9]+$/i.test(authTokenJson)) {
        logger.error('Found hash instead of JWT token in storage');
        await this.removeStorageItem('authToken');
        return false;
      }
      
      // Check if it's a raw JWT instead of JSON object (another corruption case)
      if (authTokenJson.startsWith('eyJ')) {
        logger.error('Found raw JWT instead of JSON object in storage');
        // Try to recover by wrapping it properly
        try {
          const payload = this.parseJwt(authTokenJson);
          const expiresAt = payload.exp * 1000;
          
          if (expiresAt > Date.now()) {
            // Token is valid, re-store it properly
            await this.storeAuthToken(authTokenJson, expiresAt);
            return true;
          } else {
            await this.removeStorageItem('authToken');
            return false;
          }
        } catch (recoverError) {
          logger.error('Failed to recover raw JWT:', recoverError);
          await this.removeStorageItem('authToken');
          return false;
        }
      }
      
      let authToken: AuthToken;
      try {
        authToken = JSON.parse(authTokenJson);
      } catch (parseError) {
        logger.error('Error parsing auth token JSON:', parseError);
        
        // Clear the malformed token
        await this.removeStorageItem('authToken');
        return false;
      }
      
      if (!authToken.token || typeof authToken.expiresAt !== 'number') {
        logger.error('Invalid auth token structure:', authToken);
        await this.removeStorageItem('authToken');
        return false;
      }
      
      // Validate the JWT format
      if (!this.isValidJwtFormat(authToken.token)) {
        logger.error('Auth token does not contain valid JWT format');
        await this.removeStorageItem('authToken');
        return false;
      }
      
      const currentTime = Date.now();
      const isValid = authToken.expiresAt > currentTime;
      
      if (!isValid) {
        await this.removeStorageItem('authToken');
      }
      
      return isValid;
    } catch (error) {
      logger.error('Error checking authentication status:', error);
      return false;
    }
  }

  /**
   * Get the current JWT token for API requests
   */
  public async getAuthToken(): Promise<string | null> {
    try {
      const authTokenJson = await this.getStorageItem('authToken');
      if (!authTokenJson) {
        return null;
      }
      
      // Check for corruption patterns
      if (authTokenJson.length === 64 && /^[a-f0-9]+$/i.test(authTokenJson)) {
        logger.error('Found corrupted hash instead of JWT token');
        await this.removeStorageItem('authToken');
        return null;
      }
      
      let authToken: AuthToken;
      try {
        authToken = JSON.parse(authTokenJson);
      } catch (parseError) {
        logger.error('Error parsing auth token JSON:', parseError);
        // Clear the malformed token
        await this.removeStorageItem('authToken');
        return null;
      }
      
      if (!authToken.token || typeof authToken.expiresAt !== 'number') {
        logger.error('Invalid auth token structure');
        await this.removeStorageItem('authToken');
        return null;
      }
      
      // Validate JWT format
      if (!this.isValidJwtFormat(authToken.token)) {
        logger.error('Invalid JWT format in stored token');
        await this.removeStorageItem('authToken');
        return null;
      }
      
      const currentTime = Date.now();
      
      // Check if token is expired
      if (authToken.expiresAt <= currentTime) {
        logger.info('JWT token expired, attempting provider-specific refresh...');
        
        const provider = authToken.provider || AuthProvider.GOOGLE;
        let refreshSuccessful = false;
        
        if (provider === AuthProvider.GOOGLE) {
          const freshGoogleAuth = await this.refreshGoogleTokenSilently();
          if (freshGoogleAuth && freshGoogleAuth.idToken) {
            try {
              await this.exchangeGoogleTokenForJwt(freshGoogleAuth.idToken, true);
              refreshSuccessful = true;
            } catch (refreshError) {
              logger.error('Failed to refresh expired Google token:', refreshError);
            }
          }
        } else if (provider === AuthProvider.M365) {
          const freshM365Auth = await this.refreshM365TokenSilently();
          if (freshM365Auth && freshM365Auth.accessToken) {
            try {
              await this.exchangeM365TokenForJwt(freshM365Auth.accessToken, true);
              refreshSuccessful = true;
            } catch (refreshError) {
              logger.error('Failed to refresh expired M365 token:', refreshError);
            }
          }
        }
        
        if (refreshSuccessful) {
          // Recursively call getAuthToken to get the new token
          return this.getAuthToken();
        }
        
        logger.warn('All token refresh attempts failed');
        return null;
      }
      
      return authToken.token;
    } catch (error) {
      logger.error('Error getting auth token:', error);
      return null;
    }
  }

  /**
   * Get authenticated user information - checks both providers
   */
  public async getUserInfo(): Promise<UserInfo | null> {
    try {
      // Determine current provider first
      const currentProvider = await this.getCurrentProvider();
      
      if (currentProvider === AuthProvider.M365) {
        // Try M365 user info first
        const m365UserInfoJson = await this.getStorageItem('m365UserInfo');
        if (m365UserInfoJson) {
          try {
            return JSON.parse(m365UserInfoJson);
          } catch (parseError) {
            logger.warn('Error parsing M365 user info JSON:', parseError);
            await this.removeStorageItem('m365UserInfo');
          }
        }
      }
      
      // Try Google user info (default or fallback)
      const googleUserInfoJson = await this.getStorageItem('googleUserInfo');
      if (googleUserInfoJson) {
        try {
          const userInfo = JSON.parse(googleUserInfoJson);
          // Ensure provider is set for backward compatibility
          if (!userInfo.provider) {
            userInfo.provider = AuthProvider.GOOGLE;
          }
          return userInfo;
        } catch (parseError) {
          logger.warn('Error parsing Google user info JSON:', parseError);
          await this.removeStorageItem('googleUserInfo');
        }
      }

      return null;
    } catch (error) {
      logger.error('Error getting user info:', error);
      return null;
    }
  }

  /**
   * Logout the user - clears all provider tokens
   */
  public async logout(): Promise<void> {
    try {
      // Clear all authentication data for both providers
      await Promise.all([
        this.removeStorageItem('authToken'),
        // Google tokens
        this.removeStorageItem('googleAccessToken'),
        this.removeStorageItem('googleIdToken'),
        this.removeStorageItem('googleUserInfo'),
        // M365 tokens
        this.removeStorageItem('m365AccessToken'),
        this.removeStorageItem('m365UserInfo'),

        // Clear service tokens (PagerDuty, Datadog, Jira) so they get refreshed on re-login
        this.removeStorageItem('pagerdutyTokens'),
        this.removeStorageItem('pagerdutyTokensLastUpdated'),
        this.removeStorageItem('orgName'),
        this.removeStorageItem('userData'),
        this.removeStorageItem('pagerdutyLastUpdated'),
        this.removeStorageItem('pagerdutyUserLastUpdated'),
        this.removeStorageItem('datadogAuthToken'),
        this.removeStorageItem('datadogRegion'),
        this.removeStorageItem('datadogLastUpdated'),
        this.removeStorageItem('jiraAuthData'),
        this.removeStorageItem('jiraAuthLastUpdated'),
        this.removeStorageItem('jiraDomain'),
        this.removeStorageItem('jiraLastUpdated'),
        this.removeStorageItem('jiraOrgName'),
        this.removeStorageItem('jiraOrgLastUpdated')
      ]);

      // Clear token refresh timeout
      if (this.tokenRefreshTimeoutId !== null) {
        clearTimeout(this.tokenRefreshTimeoutId);
        this.tokenRefreshTimeoutId = null;
      }

      // Reset current provider
      this.currentProvider = null;

      logger.success('Logout completed successfully, service tokens cleared');

    } catch (error) {
      logger.error('Error during logout:', error);
      throw error;
    }
  }

  /**
   * Record login history after successful authentication
   */
  public async recordLoginHistory(): Promise<void> {
    try {
      const { loginTracker } = await import('./loginTracker.js');
      const loginResult = await loginTracker.recordLogin();
      
      if (loginResult?.success) {
        logger.success('Login history recorded successfully');
        if (loginResult.data?.isFirstLogin) {
          logger.info('Welcome! This is your first login with this provider.');
        }
      }
    } catch (error) {
      logger.warn('Failed to record login history:', error);
      // Don't throw error - this shouldn't block authentication
    }
  }

  /**
   * Get the current authentication provider info
   */
  public async getProviderInfo(): Promise<{provider: AuthProvider | null, isAuthenticated: boolean}> {
    const provider = await this.getCurrentProvider();
    const isAuthenticated = await this.isAuthenticated();
    
    return {
      provider,
      isAuthenticated
    };
  }

  /**
   * Debug method to inspect all auth-related storage
   */
  public async debugStorage(): Promise<void> {
    try {
      const keys = ['authToken', 'googleAccessToken', 'googleIdToken', 'googleUserInfo'];
      
      for (const key of keys) {
        const value = await this.getStorageItem(key);
        logger.debug(`${key}:`, {
          exists: !!value,
          type: typeof value,
          length: value?.length || 0,
          preview: value ? value.substring(0, 50) + (value.length > 50 ? '...' : '') : null,
          isJSON: (() => {
            if (!value) return false;
            try {
              JSON.parse(value);
              return true;
            } catch {
              return false;
            }
          })(),
          isJWT: value ? this.isValidJwtFormat(value) : false,
          isHash: value ? /^[a-f0-9]{40,64}$/i.test(value) : false,
        });
      }
      
      // Also check raw Chrome storage
      chrome.storage.local.get(null, (items) => {
        logger.debug('Raw Chrome storage contents:', items);
      });
    } catch (error) {
      logger.error('Error debugging storage:', error);
    }
  }

  // Enhanced Helper methods for Chrome storage with mutex
  private async getStorageItem(key: string): Promise<string | null> {
    return new Promise<string | null>((resolve, reject) => {
      this.storageMutex = this.storageMutex.then(async () => {
        return new Promise<void>((mutexResolve, mutexReject) => {
          chrome.storage.local.get([key], (result) => {
            if (chrome.runtime.lastError) {
              mutexReject(chrome.runtime.lastError);
              reject(chrome.runtime.lastError);
              return;
            }
            
            const value = result[key] || null;
            
            // Additional validation for authToken
            if (key === 'authToken' && value) {
              // Detect common corruption patterns
              if (value.length === 64 && /^[a-f0-9]+$/i.test(value)) {
                logger.error('Detected hash corruption in storage for authToken');
                // Clear the corrupted token
                this.removeStorageItem('authToken').catch(logger.error);
                resolve(null);
                mutexResolve();
                return;
              }
              
              try {
                const parsed = JSON.parse(value);
                if (!parsed.token || !this.isValidJwtFormat(parsed.token)) {
                  logger.error('Retrieved corrupted authToken from storage');
                  // Clear the corrupted token
                  this.removeStorageItem('authToken').catch(logger.error);
                  resolve(null);
                  mutexResolve();
                  return;
                }
              } catch (e) {
                logger.error('Retrieved invalid JSON from storage for authToken');
                // Clear the corrupted token
                this.removeStorageItem('authToken').catch(logger.error);
                resolve(null);
                mutexResolve();
                return;
              }
            }
            
            resolve(value);
            mutexResolve();
          });
        });
      }).catch((error) => {
        reject(error);
      });
    });
  }

  private async setStorageItem(key: string, value: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      this.storageMutex = this.storageMutex.then(async () => {
        return new Promise<void>((mutexResolve, mutexReject) => {
          // Pre-validation
          if (key === 'authToken') {
            try {
              const parsed = JSON.parse(value);
              if (!parsed.token || !this.isValidJwtFormat(parsed.token)) {
                logger.error('Attempting to store invalid JWT token');
                const error = new Error('Invalid JWT token format');
                mutexReject(error);
                reject(error);
                return;
              }
            } catch (e) {
              logger.error('Invalid JSON format for authToken');
              const error = new Error('Invalid JSON format');
              mutexReject(error);
              reject(error);
              return;
            }
          }
          
          chrome.storage.local.set({ [key]: value }, () => {
            if (chrome.runtime.lastError) {
              logger.error('Chrome storage error:', chrome.runtime.lastError);
              mutexReject(chrome.runtime.lastError);
              reject(chrome.runtime.lastError);
              return;
            }
            
            resolve();
            mutexResolve();
          });
        });
      }).catch((error) => {
        reject(error);
      });
    });
  }

  private async removeStorageItem(key: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      this.storageMutex = this.storageMutex.then(async () => {
        return new Promise<void>((mutexResolve, mutexReject) => {
          chrome.storage.local.remove(key, () => {
            if (chrome.runtime.lastError) {
              mutexReject(chrome.runtime.lastError);
              reject(chrome.runtime.lastError);
              return;
            }
            resolve();
            mutexResolve();
          });
        });
      }).catch((error) => {
        reject(error);
      });
    });
  }
}

// Export singleton instance
export const authService = AuthService.getInstance();
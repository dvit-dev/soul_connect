export type RootStackParamList = {
  Home: undefined;
  Register: undefined;
  Login:
    | {
        email?: string;
        temporaryPassword?: string;
        isNewRegistration?: boolean;
      }
    | undefined;
  KeycloakAuth:
    | {
        loginHint?: string;
        kcAction?: 'UPDATE_PASSWORD';
        title?: string;
      }
    | undefined;
  ForgotPassword: {email?: string} | undefined;
  ResetPassword: {token?: string; email?: string} | undefined;
  About: undefined;
  Contact: undefined;
  Legal: {kind: 'privacy' | 'terms'};
  Payment: {
    planName: string;
    price: string;
    email: string;
    name: string;
    phone: string;
  };
  CustomerApp: undefined;
  StaffApp: undefined;
  ProfileDetail: {id: string};
  ChangePassword: undefined;
  LoginSessions: undefined;
};

export type CustomerTabParamList = {
  Discover: undefined;
  Interested: undefined;
  Account: undefined;
};

export type StaffStackParamList = {
  StaffMenu: undefined;
  Dashboard: undefined;
  Customers: undefined;
  Users: undefined;
  Transactions: undefined;
  Subscriptions: undefined;
  PaymentAccounts: undefined;
};

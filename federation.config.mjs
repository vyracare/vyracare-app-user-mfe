import { withNativeFederation, fromPackageJson } from '@angular-architects/native-federation/config';

export default withNativeFederation({
  name: 'vyracare-app-user-mfe',
  exposes: { './App': './src/app/app.ts', './Routes': './src/app/app.routes.ts' },
  shared: fromPackageJson().patch(['@angular/*'], { includeSecondaries: { keepAll: true } }),
  skip: ['rxjs/ajax', 'rxjs/fetch', 'rxjs/testing', 'rxjs/webSocket'],
  features: { denseChunking: true, denseExternals: true, strictImports: false }
});

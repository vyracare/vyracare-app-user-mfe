# Build nativo opcional de pacientes

`npm run build:native:dev` gera uma vers?o Native Federation em `dist/native-user` para valida??o. O build padr?o, o servidor local e o deploy existente continuam usando Webpack; o build nativo n?o ? publicado automaticamente nem altera a configura??o do shell.

A entrega integrada exige artefatos versionados, configura??o do shell e valida??o autenticada antes da promo??o dev ? homologa??o ? produ??o. O build isolado n?o comprova esses crit?rios.

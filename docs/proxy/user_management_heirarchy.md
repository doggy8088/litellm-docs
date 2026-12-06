import Image from '@theme/IdealImage';


# 使用者管理階層 {#user-management-hierarchy}

<Image img={require('../../img/litellm_user_heirarchy.png')} style={{ width: '100%', maxWidth: '4000px' }} />

LiteLLM 支援由使用者、團隊、組織與預算構成的階層。

- 組織可以有多個團隊。[API 參考](https://docs.litellm.ai/api-reference/#tag/organization~20management)
- 團隊可以有多個使用者。[API 參考](https://docs.litellm.ai/api-reference/#tag/team~20management)
- 使用者可以有多個金鑰，也可以加入多個團隊。[API 參考](https://docs.litellm.ai/api-reference/#tag/budget~20management)
- 金鑰可以屬於團隊或使用者。[API 參考](https://docs.litellm.ai/api-reference/#tag/Customer~20Management)


:::info

如需進一步了解角色與權限，請參閱[存取控制](./access_control)。
:::

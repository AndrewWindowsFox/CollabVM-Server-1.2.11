export default class AuthManager {
    apiEndpoint;
    secretKey;
    constructor(apiEndpoint, secretKey) {
        this.apiEndpoint = apiEndpoint;
        this.secretKey = secretKey;
    }
    async Authenticate(token, user) {
        let response = await fetch(this.apiEndpoint + '/api/v1/join', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                secretKey: this.secretKey,
                sessionToken: token,
                ip: user.IP.address
            })
        });
        // Make sure the fetch returned okay
        if (!response.ok)
            throw new Error(`Failed to query auth server: ${response.statusText}`);
        let json = (await response.json());
        if (!json.success)
            throw new Error(json.error);
        return json;
    }
}

# GitHub Codespaces academic test demo

Use the 2-core Codespace with the account's included free allowance and a zero-dollar spending cap. It is a temporary development/test environment, not production or 24/7 hosting. Do not enable paid usage or enter real identity data.

In a new Codespace on main:
```sh
bash deploy/start-codespaces-demo.sh
```

The script uses the same pinned Fabric and CA versions as the verified local deployment and runs the synthetic transaction acceptance suite. Forward only port 4111 in the Codespaces Ports panel, initially Private. Never forward peer, orderer, CA or database ports. GitHub supplies HTTPS for the preview. Check that the final acceptance output passes before sharing a demo. Account passwords are randomly generated in the ignored private environment file. Read them only in your own Codespace terminal, not in chat or commits.

Codespaces stop on idle timeout and have limited included storage and compute. Stop the Codespace when done. A permanently available Ubuntu deployment still requires a separate authorized VM.

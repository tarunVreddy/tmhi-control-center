# Contributing

Thanks for helping improve TMHI Control Center.

## Local setup

```bash
python -m venv .venv
. .venv/bin/activate
pip install -r backend/requirements-dev.txt
pytest -q backend
```

Build the container before submitting Docker-related changes:

```bash
docker build -t tmhi-control-center:test .
```

The active GitHub Actions workflow also builds pull requests and publishes the
Docker Hub image from `main` after `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`
are configured in the GitHub repository.

## Pull requests

- Keep the gateway automation safe by default.
- Add or update tests when changing outage detection, reboot limits, cooldowns, authentication, or gateway requests.
- Never include gateway passwords, API tokens, bearer tokens, cookies, Wi-Fi credentials, or unsanitized logs.
- Explain which physical gateway model was tested, when applicable.

## Gateway support

Only add a gateway after its local API behavior is understood and the implementation can fail safely. Undocumented firmware behavior may change without notice.

This project should not include aggressive endpoint fuzzing or features intended to bypass provider or device access controls.

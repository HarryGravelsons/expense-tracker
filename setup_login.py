import getpass
import secrets

import auth

CONFIG_FILENAME = "auth_config.py"

def ask_username():
    """Ask until the user gives a non-empty username."""
    while True:
        username = input("Choose a username: ").strip()
        if username:
            return username
        print("Please enter something.")

def ask_password():
    """Ask for a password twice and keep asking until both entries match."""
    while True:
        password = getpass.getpass("Choose a password: ")
        if not password:
            print("Please enter something.")
            continue
        confirm = getpass.getpass("Type it again: ")
        if password == confirm:
            return password
        print("Those didn't match, try again.")

def write_config(username, salt, password_hash):
    """Write the username, password hash and a fresh secret key to auth_config.py."""
    secret_key = secrets.token_hex(32)
    with open(CONFIG_FILENAME, "w") as file:
        file.write(f'SECRET_KEY = "{secret_key}"\n')
        file.write(f'USERNAME = "{username}"\n')
        file.write(f'PASSWORD_SALT = "{salt}"\n')
        file.write(f'PASSWORD_HASH = "{password_hash}"\n')

def main():
    """One-off setup: ask for login details and write auth_config.py."""
    username = ask_username()
    password = ask_password()
    salt, password_hash = auth.hash_password(password)
    write_config(username, salt, password_hash)
    print(f"Saved. {CONFIG_FILENAME} was created - it's gitignored, so it stays on this computer only.")

if __name__ == "__main__":
    main()

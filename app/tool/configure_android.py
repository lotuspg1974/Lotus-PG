"""Run after `flutter create`: sets permissions, app name and release signing."""
import pathlib

manifest = pathlib.Path('android/app/src/main/AndroidManifest.xml')
text = manifest.read_text()
links = ''.join(
    f'<intent><action android:name="android.intent.action.VIEW"/><data android:scheme="{s}"/></intent>'
    for s in ('https', 'tel', 'mailto'))
assert 'android:label="lotus_pg_app"' in text, 'Flutter manifest template changed'
text = text.replace('android:label="lotus_pg_app"', 'android:label="Lotus PG"')
text = text.replace('<application', f'<uses-permission android:name="android.permission.INTERNET"/>\n    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES"/>\n    <queries>{links}</queries>\n    <application', 1)
manifest.write_text(text)

gradle = pathlib.Path('android/app/build.gradle.kts')
text = gradle.read_text()
debug = 'signingConfig = signingConfigs.getByName("debug")'
assert debug in text and 'buildTypes {' in text, 'Flutter Gradle template changed'
signing = '''signingConfigs {
        create("release") {
            storeFile = file("upload.jks")
            storePassword = System.getenv("KEYSTORE_PASSWORD")
            keyAlias = "lotus"
            keyPassword = System.getenv("KEYSTORE_PASSWORD")
        }
    }

    buildTypes {'''
text = text.replace('buildTypes {', signing, 1).replace(debug, 'signingConfig = signingConfigs.getByName("release")')
gradle.write_text(text)

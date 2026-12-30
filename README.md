# Longitudinal Health Visualizer

> We did our best to build something useful, and we hope it helps you. We share the code as is, without guarantees. Please decide whether it meets your needs. You are responsible for protecting your data. See the licenses and third-party notices.

**[Read the step-by-step guide](START-HERE.md)** · [Get the blank template (62 MB)](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v1.0.0-rc.4.2/LongitudinalHealthVisualizer-v1.0.0-rc.4.html) · [LOINC notice](THIRD_PARTY_NOTICES.md#loinc) · [Explore fictional examples](https://longitudinal-health-visualizer.pages.dev/)

The offline viewer accepts MyChart downloads. No installation, GitHub account or AI required. The gallery is read-only fiction.

## Download and open the blank viewer

1. [Download the blank template](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v1.0.0-rc.4.2/LongitudinalHealthVisualizer-v1.0.0-rc.4.html). Alternatively, use **Download raw file** on the [GitHub source file](offline/LongitudinalHealthVisualizer-v1.0.0-rc.4.html). Open `LongitudinalHealthVisualizer-v1.0.0-rc.4.html` from your downloads.
2. Turn off screen sharing and remote control. Select **Get started**, then **Myself** or **Someone I help**. For an extracted MyChart download, select **Choose MyChart folder** and pick the whole export folder. For the original ZIP or clinical XML, select **Choose ZIP or XML files**.
3. Check the person, hospital or clinic, dates, and any skipped or held entries against your originals. Stop if you are unsure. If everything matches, choose **Yes, add these records**. Your changes are in this tab until you save.
4. Create a password privately and keep it separately. Choose **Save dashboard** for a manual download. The viewer encrypts the imported data with your password and saves it with the viewer in one HTML file.
5. **Choose the file that you just downloaded.** Enter the password for that copy. Choose **Verify and view my results** to keep working or **Verify and lock** to finish. Keep the tab open if the check fails.

Need records? Select **Help me get my records**. Export your records from each portal. Import the supported files for one person. Saving an empty dashboard is optional.

**Optional Python/AI route:** [Reproduce the three examples](docs/rehearse.md) using the source ZIP (**Code → Download ZIP**). A fully local AI follows [AGENTS.md](AGENTS.md) and the [batch guide](docs/local-agent.md#check-mixed-exports-in-one-pass). Online AI gives directions only.

## Read your results

In **Trends**, open **Results worth discussing**. Check dates outside the reported range, including earlier readings when the latest is in range. Select a point to compare the value, unit and limits with the original. The two-date filter helps you find results to ask about. Ask your care team what they mean.

Use [Record review](docs/enrichment-review.md) to check coverage, omitted reports and medication history. [Clinical findings and offline dictionaries](docs/clinical-reference.md) lets you look up codes locally.

## Return to your dashboard

Open your latest trusted HTML dashboard and unlock it. You can also select **Open a saved dashboard** in the blank viewer. Make a backup before **Add data**. Check the save status. Safari manual saves create new copies. Keep the previous verified copy until the new one opens.

## Protect every copy

Check where your browser saves files. Synced folders and automatic backups can create extra copies. Protect exports, unencrypted CSVs, visit summaries and printouts. There is no password reset.

## Copy this prompt for your AI

[Optional AI instructions](START-HERE.md#copy-the-ai-prompt) · [Offline guide](offline/START-HERE.html) · [More guides](docs/quick-start.md)

## Project

[V17 enrichment · download the 30 sources and reproduce the build](docs/rebuild-enrichment.md)

v1.0.0-rc.4.2 (viewer filename rc.4) · [Release notes](docs/preview.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [License](LICENSE) · [Third-party notices and LOINC terms](THIRD_PARTY_NOTICES.md)

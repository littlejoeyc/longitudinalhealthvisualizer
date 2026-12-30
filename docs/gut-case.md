# Practice a lab correction

One fictional clinic export includes an unresolved hemoglobin entry from September 21, 2022 at 15:24. Its comment records the earlier number, 12.7 g/dL. The amended report gives 11.7 g/dL. A November 16 draw also reads 12.7 g/dL. The November measurement stays in the chart because it came from a separate draw.

Open the Crohn’s example in **Practice-Gallery.html** and choose **History** → **View prior result**. To practice applying the update yourself, start with a blank viewer and the two files in the kit’s `practice-json/` directory. Keep this exercise separate from personal records and older practice copies.

## Try the update

1. Choose **Import medical records**. Under **Other files**, select `gut-before.json`. Confirm the fictional chart and import it. Look for the September entry. Its numeric field is blank, so it stays out of calculations. The rest of the blood count already reflects the amendment.
2. Save and verify a [practice dashboard](intake.md) with a disposable practice password. Open that saved copy and unlock it.
3. Choose **Add data** and select `gut-after.json`. Review and import the change. Save again, verify the file and reopen it.
4. Check September and November separately. The older September comment stays in **History**. The same update a second time should produce no new observations.

Both files contain 3,080 current observations. The number of reported lab components rises from 2,856 to 2,857. The missing stool report stays missing. The viewer recognizes this particular fictional amendment by its source, result identity and revision. An unresolved conflict in a personal file requires its own evidence.

## Recreate the exercise

From the repository root, use unused output names outside the software folder.

```sh
python3 -B gallery/build.py --reproduce
python3 -B scripts/prepare.py --demo gut --before-correction --out ../gut-before.json
python3 -B scripts/prepare.py --demo gut --out ../gut-after.json
```

The [case generator](../gallery/generator/gut.py) defines the draws. The [practice adapter](../scripts/gut_case.py) represents the unresolved field and the correction. The [tests](../tests/test_gut_case.py) check the distinction between reports and draws. See the [complete case](../gallery/docs/gut.md) for the hospital handoff and symptom diary.

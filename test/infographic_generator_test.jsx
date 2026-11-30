(function runInfographicGeneratorTest_2026() {
#include "../src/geometry.jsx"
#include "../src/drawing.jsx"
#include "../src/item_layout.jsx"
#include "../src/item_drawing.jsx"
#include "../src/category_labels.jsx"
#include "../src/layout_optimization.jsx"
#include "../src/center_drawing.jsx"
#include "../src/infographic_generator.jsx"

    function assertInfographicGenerator(condition, message) {
        if (!condition) {
            throw new Error("Infographic generator test failed: " + message);
        }
    }

    function selectGeneratorTestFont() {
        var candidateNames = [
            "ArialMT",
            "Arial",
            "Arial-Regular",
            "Helvetica",
            "HelveticaNeue",
            "Calibri",
            "TimesNewRomanPSMT",
            "Verdana"
        ];
        var candidateIndex;
        for (candidateIndex = 0; candidateIndex < candidateNames.length;
            candidateIndex++) {
            try {
                var candidateFont = app.textFonts.getByName(
                    candidateNames[candidateIndex]);
                if (candidateFont && typeof candidateFont.name === "string" &&
                    candidateFont.name.length > 0) {
                    return candidateFont.name;
                }
            } catch (candidateLookupError) {
                // Try the next explicitly approved standard Latin font.
            }
        }

        throw new Error("Generator test environment error: none of the " +
            "approved standard Latin fonts (Arial, Helvetica, Calibri, " +
            "Times New Roman, or Verdana) is installed. Install one of these " +
            "fonts and rerun the test.");
    }

    function findGeneratorLayer(layerCollection, expectedName) {
        var layerIndex;
        for (layerIndex = 0; layerIndex < layerCollection.length;
            layerIndex++) {
            if (layerCollection[layerIndex].name === expectedName) {
                return layerCollection[layerIndex];
            }
        }
        return null;
    }

    function findGeneratorGroup(groupCollection, expectedName) {
        var groupIndex;
        for (groupIndex = 0; groupIndex < groupCollection.length;
            groupIndex++) {
            if (groupCollection[groupIndex].name === expectedName) {
                return groupCollection[groupIndex];
            }
        }
        return null;
    }

    function findGeneratorItemGroup(itemsRoot, categoryIndex, categoryName,
        itemIndex, itemName) {
        var categoryGroup = findGeneratorGroup(itemsRoot.groupItems,
            "Category " + String(categoryIndex) + " - " + categoryName);
        if (categoryGroup === null) {
            return null;
        }
        return findGeneratorGroup(categoryGroup.groupItems,
            "Item " + String(itemIndex) + " - " + itemName);
    }

    function expectGeneratorFailure(result, expectedStage) {
        assertInfographicGenerator(result && result.success === false,
            "invalid or injected-failure generation should return failure");
        assertInfographicGenerator(result.stage === expectedStage,
            "failure should report stage " + expectedStage);
        assertInfographicGenerator(typeof result.error === "string" &&
            result.error.length > 0,
            "failure result should contain a readable error message");
    }

    if (app.documents.length === 0) {
        throw new Error("Open an Illustrator document with a visible artboard " +
            "before running this integration test.");
    }

    var documentRef_2026 = app.activeDocument;
    var originalCoordinateSystem_2026 = app.coordinateSystem;
    var originalActiveLayer_2026 = documentRef_2026.activeLayer;
    var successfulResult_2026;
    var invalidResult_2026;
    var injectedFailureResult_2026;
    var testError_2026;

    try {
        app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
        var sampleConfiguration_2026 =
            createSampleInfographicConfiguration();
        var configuredFontName_2026 = selectGeneratorTestFont();
        sampleConfiguration_2026.itemAppearance.fontName =
            configuredFontName_2026;
        sampleConfiguration_2026.categoryLabels.fontName =
            configuredFontName_2026;
        var layerCountBeforeSuccess_2026 = documentRef_2026.layers.length;
        successfulResult_2026 = generateCircularInfographic(
            sampleConfiguration_2026);

        assertInfographicGenerator(successfulResult_2026.success === true,
            "fixed sample should generate successfully");
        assertInfographicGenerator(successfulResult_2026.layer !== null,
            "successful result should return its generated root layer");
        assertInfographicGenerator(documentRef_2026.layers.length ===
            layerCountBeforeSuccess_2026 + 1,
            "generation should add exactly one top-level infographic layer");
        assertInfographicGenerator(app.coordinateSystem ===
            CoordinateSystem.DOCUMENTCOORDINATESYSTEM,
            "generation should restore the original coordinate system");
        assertInfographicGenerator(documentRef_2026.activeLayer ===
            originalActiveLayer_2026,
            "generation should restore the original active layer");

        var generatedRootLayer_2026 = successfulResult_2026.layer;
        assertInfographicGenerator(
            generatedRootLayer_2026.name.indexOf("Circular Infographic") === 0,
            "root layer should use the Circular Infographic name");
        assertInfographicGenerator(generatedRootLayer_2026.layers.length === 3,
            "root layer should contain three required sublayers");

        var categoriesLayer_2026 = findGeneratorLayer(
            generatedRootLayer_2026.layers, "01_Categories");
        var itemsLayer_2026 = findGeneratorLayer(
            generatedRootLayer_2026.layers, "02_Items");
        var centerLayer_2026 = findGeneratorLayer(
            generatedRootLayer_2026.layers, "03_Center");
        assertInfographicGenerator(categoriesLayer_2026 !== null &&
            itemsLayer_2026 !== null && centerLayer_2026 !== null,
            "required sublayer names should be present");

        assertInfographicGenerator(categoriesLayer_2026.groupItems.length === 3,
            "each category should own one category group");
        assertInfographicGenerator(
            successfulResult_2026.categoryGroups.length === 3,
            "result should return all category groups");
        var categoryIndex_2026;
        var expectedItemCount_2026 = [2, 3, 2];
        for (categoryIndex_2026 = 0; categoryIndex_2026 < 3;
            categoryIndex_2026++) {
            var categoryData_2026 =
                sampleConfiguration_2026.categories[categoryIndex_2026];
            var categoryGroupName_2026 = "Category " +
                ((categoryIndex_2026 < 9) ? "0" : "") +
                String(categoryIndex_2026 + 1) + " - " + categoryData_2026.name;
            var categoryGroup_2026 = findGeneratorGroup(
                categoriesLayer_2026.groupItems, categoryGroupName_2026);
            assertInfographicGenerator(categoryGroup_2026 !== null,
                "category group should preserve its identity");
            assertInfographicGenerator(categoryGroup_2026.pathItems.length === 1,
                "category group should contain its ring segment path");
            assertInfographicGenerator(categoryGroup_2026.pathItems[0].name ===
                "Arc" && categoryGroup_2026.pathItems[0].closed === true &&
                categoryGroup_2026.pathItems[0].filled === true &&
                categoryGroup_2026.pathItems[0].stroked === false,
                "ring segment should be an editable filled native path");
            assertInfographicGenerator(categoryGroup_2026.groupItems.length === 1,
                "category group should contain its category label group");
            var categoryLabelGroup_2026 =
                categoryGroup_2026.groupItems[0];
            assertInfographicGenerator(categoryLabelGroup_2026.name ===
                categoryGroupName_2026 &&
                categoryLabelGroup_2026.textFrames.length === 1,
                "category group should contain its editable category label");
            assertInfographicGenerator(
                categoryLabelGroup_2026.textFrames[0].contents ===
                    categoryData_2026.name,
                "category label should preserve its category name");
            assertInfographicGenerator(
                categoryLabelGroup_2026.textFrames[0].textRange
                    .characterAttributes.textFont.name ===
                        configuredFontName_2026,
                "generator should pass the category font to curved labels");

            var itemCategoryGroup_2026 = findGeneratorGroup(
                successfulResult_2026.itemsGroup.groupItems,
                "Category " + String(categoryIndex_2026 + 1) + " - " +
                    categoryData_2026.name);
            assertInfographicGenerator(itemCategoryGroup_2026 !== null &&
                itemCategoryGroup_2026.groupItems.length ===
                    expectedItemCount_2026[categoryIndex_2026],
                "item groups should be nested under the matching category");
            var itemIndex_2026;
            for (itemIndex_2026 = 0;
                itemIndex_2026 < categoryData_2026.items.length;
                itemIndex_2026++) {
                var itemData_2026 = categoryData_2026.items[itemIndex_2026];
                var itemGroup_2026 = findGeneratorItemGroup(
                    successfulResult_2026.itemsGroup,
                    categoryIndex_2026 + 1,
                    categoryData_2026.name,
                    itemIndex_2026 + 1,
                    itemData_2026.name);
                assertInfographicGenerator(itemGroup_2026 !== null &&
                    itemGroup_2026.pathItems.length === 1 &&
                    itemGroup_2026.textFrames.length === 1,
                    "each item group should contain one icon and one label");
                assertInfographicGenerator(
                    itemGroup_2026.pathItems[0].typename === "PathItem" &&
                    itemGroup_2026.textFrames[0].typename === "TextFrame" &&
                    itemGroup_2026.textFrames[0].contents === itemData_2026.name,
                    "item icon and text should remain native and editable");
                assertInfographicGenerator(
                    itemGroup_2026.textFrames[0].textRange.characterAttributes
                        .textFont.name === configuredFontName_2026,
                    "generator should pass the configured item font face");
            }
        }

        var centerCircleItem_2026 = successfulResult_2026.centerCircle;
        assertInfographicGenerator(typeof centerCircleItem_2026 !== "undefined" &&
            centerCircleItem_2026 !== null,
            "center circle should be returned by the generator");
        assertInfographicGenerator(centerCircleItem_2026.typename === "PathItem",
            "center circle should be a native editable PathItem");
        assertInfographicGenerator(centerCircleItem_2026.name === "Inner Circle",
            "center circle should retain its assigned name");
        assertInfographicGenerator(centerCircleItem_2026.closed === true,
            "center circle path should be closed");
        assertInfographicGenerator(centerLayer_2026.pathItems.length === 1 &&
            centerCircleItem_2026.layer.name === centerLayer_2026.name &&
            centerCircleItem_2026.parent.name === centerLayer_2026.name,
            "center circle should belong to the 03_Center layer");
        assertInfographicGenerator(successfulResult_2026.optimization &&
            successfulResult_2026.optimization.detectedCollisions instanceof Array &&
            successfulResult_2026.optimization.adjustments instanceof Array &&
            successfulResult_2026.optimization.unresolvedCollisions instanceof Array &&
            typeof successfulResult_2026.optimization.unresolvedCollisionCount ===
                "number",
            "generation should return the optimizer's structured report");
        assertInfographicGenerator(successfulResult_2026.counts.categories === 3 &&
            successfulResult_2026.counts.items === 7,
            "generation counts should match the fixed sample");
        assertInfographicGenerator(Math.abs(
            successfulResult_2026.categoryLayout[0].startAngle - (-78)) <
                0.000001,
            "rotation should be applied once to the category starting angle");
        assertInfographicGenerator(
            successfulResult_2026.itemLayout[1].items[1].angle === 102 &&
            successfulResult_2026.itemLayout[1].items[1].isManual === true,
            "manual item angle should receive the diagram rotation exactly once");
        assertInfographicGenerator(
            successfulResult_2026.itemLayout[0].items[0].radialDistanceMm === 69,
            "item center radius should include icon gap and half icon diameter");

        var layerCountBeforeInvalid_2026 = documentRef_2026.layers.length;
        var pageItemCountBeforeInvalid_2026 = documentRef_2026.pageItems.length;
        var invalidConfiguration_2026 =
            createSampleInfographicConfiguration();
        invalidConfiguration_2026.innerRadiusMm =
            invalidConfiguration_2026.outerRadiusMm;
        invalidResult_2026 = generateCircularInfographic(
            invalidConfiguration_2026);
        expectGeneratorFailure(invalidResult_2026, "validation");
        assertInfographicGenerator(documentRef_2026.layers.length ===
            layerCountBeforeInvalid_2026 &&
            documentRef_2026.pageItems.length === pageItemCountBeforeInvalid_2026,
            "invalid configuration must not create or alter artwork");
        assertInfographicGenerator(documentRef_2026.activeLayer ===
            originalActiveLayer_2026 && app.coordinateSystem ===
                CoordinateSystem.DOCUMENTCOORDINATESYSTEM,
            "validation failure should leave active layer and coordinates intact");

        var invalidFontConfigurations_2026 = [];
        var invalidItemFontConfiguration_2026 =
            createSampleInfographicConfiguration();
        invalidItemFontConfiguration_2026.itemAppearance.fontName =
            "__Missing_Item_Font_For_Generator_Test__";
        invalidFontConfigurations_2026.push(invalidItemFontConfiguration_2026);
        var invalidCategoryFontConfiguration_2026 =
            createSampleInfographicConfiguration();
        invalidCategoryFontConfiguration_2026.categoryLabels.fontName =
            "__Missing_Category_Font_For_Generator_Test__";
        invalidFontConfigurations_2026.push(
            invalidCategoryFontConfiguration_2026);
        var invalidFontIndex_2026;
        for (invalidFontIndex_2026 = 0;
            invalidFontIndex_2026 < invalidFontConfigurations_2026.length;
            invalidFontIndex_2026++) {
            var layersBeforeFontValidation_2026 =
                documentRef_2026.layers.length;
            var pageItemsBeforeFontValidation_2026 =
                documentRef_2026.pageItems.length;
            var invalidFontResult_2026 = generateCircularInfographic(
                invalidFontConfigurations_2026[invalidFontIndex_2026]);
            expectGeneratorFailure(invalidFontResult_2026, "validation");
            assertInfographicGenerator(documentRef_2026.layers.length ===
                layersBeforeFontValidation_2026 &&
                documentRef_2026.pageItems.length ===
                    pageItemsBeforeFontValidation_2026,
                "missing fonts must be rejected before creating Illustrator artwork");
        }

        var invalidWidthConfiguration_2026 =
            createSampleInfographicConfiguration();
        invalidWidthConfiguration_2026.itemAppearance.maxTextWidthMm = -1;
        var layersBeforeWidthValidation_2026 = documentRef_2026.layers.length;
        var pageItemsBeforeWidthValidation_2026 =
            documentRef_2026.pageItems.length;
        var invalidWidthResult_2026 = generateCircularInfographic(
            invalidWidthConfiguration_2026);
        expectGeneratorFailure(invalidWidthResult_2026, "validation");
        assertInfographicGenerator(documentRef_2026.layers.length ===
            layersBeforeWidthValidation_2026 &&
            documentRef_2026.pageItems.length === pageItemsBeforeWidthValidation_2026,
            "negative maximum width must be rejected before artwork creation");

        var invalidFontSizeConfiguration_2026 =
            createSampleInfographicConfiguration();
        invalidFontSizeConfiguration_2026.itemAppearance.fontSizePt = 0;
        var layersBeforeFontSizeValidation_2026 = documentRef_2026.layers.length;
        var pageItemsBeforeFontSizeValidation_2026 =
            documentRef_2026.pageItems.length;
        var invalidFontSizeResult_2026 = generateCircularInfographic(
            invalidFontSizeConfiguration_2026);
        expectGeneratorFailure(invalidFontSizeResult_2026, "validation");
        assertInfographicGenerator(documentRef_2026.layers.length ===
            layersBeforeFontSizeValidation_2026 &&
            documentRef_2026.pageItems.length ===
                pageItemsBeforeFontSizeValidation_2026,
            "invalid font size must be rejected before artwork creation");

        var layerCountBeforeInjectedFailure_2026 =
            documentRef_2026.layers.length;
        var pageItemCountBeforeInjectedFailure_2026 =
            documentRef_2026.pageItems.length;
        var originalDrawRingSegment_2026 = drawRingSegment;
        try {
            drawRingSegment = function () {
                throw new Error("Injected drawing failure for cleanup test.");
            };
            injectedFailureResult_2026 = generateCircularInfographic(
                createSampleInfographicConfiguration());
        } finally {
            drawRingSegment = originalDrawRingSegment_2026;
        }
        expectGeneratorFailure(injectedFailureResult_2026, "generation");
        assertInfographicGenerator(injectedFailureResult_2026.cleanupError === null,
            "injected drawing failure should clean up its generated layer");
        assertInfographicGenerator(documentRef_2026.layers.length ===
            layerCountBeforeInjectedFailure_2026 &&
            documentRef_2026.pageItems.length ===
                pageItemCountBeforeInjectedFailure_2026,
            "failure cleanup must remove only the new infographic artwork");
        assertInfographicGenerator(generatedRootLayer_2026.parent !== null &&
            findGeneratorLayer(documentRef_2026.layers,
                generatedRootLayer_2026.name) === generatedRootLayer_2026,
            "failure cleanup must leave earlier artwork untouched");
        assertInfographicGenerator(documentRef_2026.activeLayer ===
            originalActiveLayer_2026 && app.coordinateSystem ===
                CoordinateSystem.DOCUMENTCOORDINATESYSTEM,
            "generation failure should restore active layer and coordinates");
    } catch (caughtTestError) {
        testError_2026 = caughtTestError;
    } finally {
        app.coordinateSystem = originalCoordinateSystem_2026;
        documentRef_2026.activeLayer = originalActiveLayer_2026;
    }

    if (testError_2026) {
        throw testError_2026;
    }

    alert("Infographic generator test passed. Created 3 category groups, 7 " +
        "item groups, 1 center circle, and an optimization report. Verified " +
        "layer hierarchy, editability, rotation, icon distance, coordinate " +
        "and active-layer restoration, invalid-input preflight, and cleanup " +
        "after an injected drawing failure.");
})();
